import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AdminSellerService } from './admin-seller.service';

describe('AdminSellerService', () => {
  let service: AdminSellerService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      sellerProfile: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'seller-1',
          businessName: 'Gás do Bairro',
          approved: false,
          userId: 'user-seller-1',
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };

    prisma = {
      sellerProfile: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'seller-1',
            businessName: 'Gás do Bairro',
            latitude: null,
            longitude: null,
            user: {
              id: 'user-seller-1',
              name: 'Ana Costa',
              phone: '+244923456789',
              createdAt: new Date('2026-12-27T10:00:00Z'),
            },
          },
        ]),
      },
      $transaction: jest.fn((callback: (client: unknown) => Promise<unknown>) => callback(tx)),
    };

    service = new AdminSellerService(prisma as unknown as PrismaService);
  });

  it('lists only pending applications owned by active users', async () => {
    const result = await service.listPendingSellers();

    expect(prisma.sellerProfile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { approved: false, user: { active: true } },
      }),
    );
    expect(result).toEqual([
      expect.objectContaining({
        id: 'seller-1',
        businessName: 'Gás do Bairro',
        status: 'PENDING_APPROVAL',
        owner: expect.objectContaining({
          phone: '+244923456789',
        }),
      }),
    ]);
  });

  it('approves a seller and records the administrator audit event in one transaction', async () => {
    const result = await service.approveSeller('seller-1', 'admin-1');

    expect(tx.sellerProfile.update).toHaveBeenCalledWith({
      where: { id: 'seller-1' },
      data: { approved: true },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: {
        userId: 'admin-1',
        action: 'SELLER_APPROVED',
        entity: 'SellerProfile',
        entityId: 'seller-1',
        metadata: { ownerUserId: 'user-seller-1' },
      },
    });
    expect(result).toEqual({
      id: 'seller-1',
      businessName: 'Gás do Bairro',
      approved: true,
      status: 'APPROVED',
    });
  });

  it('does not update or audit an application for an inactive or missing user', async () => {
    tx.sellerProfile.findFirst.mockResolvedValue(null);

    await expect(service.approveSeller('seller-1', 'admin-1')).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(tx.sellerProfile.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });

  it('does not update an already approved seller but keeps the audit trail', async () => {
    tx.sellerProfile.findFirst.mockResolvedValue({
      id: 'seller-1',
      businessName: 'Gás do Bairro',
      approved: true,
      userId: 'user-seller-1',
    });

    const result = await service.approveSeller('seller-1', 'admin-1');

    expect(tx.sellerProfile.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).toHaveBeenCalled();
    expect(result.status).toBe('APPROVED');
  });
});
