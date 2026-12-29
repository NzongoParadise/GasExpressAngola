import { Module } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { createHash } from 'node:crypto';
import { request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AdminCatalogController } from './admin-catalog.controller';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminSellerController } from './admin-seller.controller';
import { AdminSellerService } from './admin-seller.service';

const tokens = {
  customer: { value: 'customer-token', roles: [UserRole.CUSTOMER] },
  seller: { value: 'seller-token', roles: [UserRole.SELLER] },
  admin: { value: 'admin-token', roles: [UserRole.ADMIN] },
} as const;

const sessionsByHash = new Map<
  string,
  {
    id: string;
    revokedAt: null;
    expiresAt: Date;
    user: {
      id: string;
      phone: string;
      name: string;
      active: boolean;
      roles: UserRole[];
    };
  }
>();

for (const [role, token] of Object.entries(tokens)) {
  sessionsByHash.set(createHash('sha256').update(token.value).digest('hex'), {
    id: `${role}-session`,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    user: {
      id: `${role}-user`,
      phone: '+244923456789',
      name: role,
      active: true,
      roles: [...token.roles],
    },
  });
}

const prismaMock = {
  authSession: {
    findUnique: jest.fn(({ where }: { where: { tokenHash: string } }) =>
      Promise.resolve(sessionsByHash.get(where.tokenHash) ?? null),
    ),
  },
};

const catalogServiceMock = {
  listProducts: jest.fn().mockResolvedValue([]),
  createProduct: jest.fn().mockResolvedValue({ id: 'product-1' }),
  updateProduct: jest.fn().mockResolvedValue({ id: 'product-1' }),
};

const sellerServiceMock = {
  listPendingSellers: jest.fn().mockResolvedValue([]),
  approveSeller: jest.fn().mockResolvedValue({ id: 'seller-1' }),
};

@Module({
  controllers: [AdminCatalogController, AdminSellerController],
  providers: [
    AuthSessionGuard,
    RolesGuard,
    { provide: PrismaService, useValue: prismaMock },
    { provide: AdminCatalogService, useValue: catalogServiceMock },
    { provide: AdminSellerService, useValue: sellerServiceMock },
  ],
})
class AdminAccessTestModule {}

const endpoints = [
  { method: 'GET', path: '/admin/catalog/products' },
  {
    method: 'POST',
    path: '/admin/catalog/products',
    body: { name: 'Botija de gás', capacityKg: '13' },
  },
  {
    method: 'PATCH',
    path: '/admin/catalog/products/product-1',
    body: { active: false },
  },
  { method: 'GET', path: '/admin/sellers/pending' },
  { method: 'POST', path: '/admin/sellers/seller-1/approve' },
] as const;

describe('admin endpoint access over HTTP', () => {
  let app: INestApplication | undefined;
  let baseUrl: string;

  beforeAll(async () => {
    app = await NestFactory.create(AdminAccessTestModule, { logger: false });
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app?.close();
  });

  const request = (endpoint: (typeof endpoints)[number], token?: string) =>
    new Promise<number>((resolve, reject) => {
      const request = httpRequest(
        `${baseUrl}${endpoint.path}`,
        {
          method: endpoint.method,
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...('body' in endpoint
              ? { 'Content-Type': 'application/json' }
              : {}),
          },
        },
        (response) => {
          response.resume();
          resolve(response.statusCode ?? 0);
        },
      );

      request.on('error', reject);
      if ('body' in endpoint) {
        request.write(JSON.stringify(endpoint.body));
      }
      request.end();
    });

  for (const endpoint of endpoints) {
    const label = `${endpoint.method} ${endpoint.path}`;

    it(`${label} rejects anonymous access`, async () => {
      const status = await request(endpoint);

      expect(status).toBe(401);
    });

    for (const role of ['customer', 'seller'] as const) {
      it(`${label} rejects ${role} access`, async () => {
        const status = await request(endpoint, tokens[role].value);

        expect(status).toBe(403);
      });
    }

    it(`${label} allows an authenticated admin`, async () => {
      const status = await request(endpoint, tokens.admin.value);

      expect(status).toBeGreaterThanOrEqual(200);
      expect(status).toBeLessThan(300);
    });
  }
});
