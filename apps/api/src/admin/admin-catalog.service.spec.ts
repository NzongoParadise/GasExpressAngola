import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AdminCatalogService } from './admin-catalog.service';

describe('AdminCatalogService', () => {
  let service: AdminCatalogService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      product: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'product-1',
            name: 'Botija de gás',
            capacityKg: { toString: () => '13' },
            active: true,
            _count: { sellerProducts: 2 },
          },
        ]),
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue({
          id: 'product-1',
          name: 'Botija de gás',
          capacityKg: { toString: () => '13' },
          active: true,
        }),
        create: jest.fn().mockResolvedValue({
          id: 'product-2',
          name: 'Botija 6 kg',
          capacityKg: { toString: () => '6' },
          active: true,
        }),
        update: jest.fn().mockResolvedValue({
          id: 'product-1',
          name: 'Botija de gás',
          capacityKg: { toString: () => '13' },
          active: false,
          _count: { sellerProducts: 1 },
        }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };
    prisma.$transaction = jest.fn(
      (callback: (client: unknown) => Promise<unknown>) =>
        callback({ product: prisma.product, auditLog: prisma.auditLog }),
    );

    service = new AdminCatalogService(prisma as unknown as PrismaService);
  });

  it('lists catalog products with seller usage counts', async () => {
    const result = await service.listProducts();

    expect(prisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ active: 'desc' }, { name: 'asc' }, { capacityKg: 'asc' }],
      }),
    );
    expect(result[0]).toEqual({
      id: 'product-1',
      name: 'Botija de gás',
      capacityKg: '13',
      active: true,
      sellerCount: 2,
    });
  });

  it('creates a catalog item and audits the administrator action', async () => {
    const result = await service.createProduct('admin-1', {
      name: ' Botija 6 kg ',
      capacityKg: '6',
    });

    expect(prisma.product.create).toHaveBeenCalledWith({
      data: {
        name: 'Botija 6 kg',
        capacityKg: expect.any(Object),
        active: true,
      },
      select: { id: true, name: true, capacityKg: true, active: true },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'admin-1',
          action: 'CATALOG_PRODUCT_CREATED',
          entityId: 'product-2',
        }),
      }),
    );
    expect(result).toMatchObject({
      id: 'product-2',
      name: 'Botija 6 kg',
      capacityKg: '6',
      active: true,
    });
  });

  it('rejects duplicate name and capacity combinations', async () => {
    prisma.product.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(
      service.createProduct('admin-1', {
        name: 'Botija 6 kg',
        capacityKg: '6',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('updates active state and audits the changed field', async () => {
    const result = await service.updateProduct('admin-1', 'product-1', {
      active: false,
    });

    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 'product-1' },
      data: { name: 'Botija de gás', capacityKg: expect.any(Object), active: false },
      select: {
        id: true,
        name: true,
        capacityKg: true,
        active: true,
        _count: { select: { sellerProducts: true } },
      },
    });
    expect(prisma.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'CATALOG_PRODUCT_UPDATED',
          entityId: 'product-1',
        }),
      }),
    );
    expect(result.active).toBe(false);
  });
});
