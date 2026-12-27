import { BadRequestException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SellerService } from './seller.service';

describe('SellerService', () => {
  let service: SellerService;
  let prisma: any;
  let tx: any;

  beforeEach(() => {
    tx = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          roles: [UserRole.CUSTOMER],
          active: true,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      sellerProfile: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'seller-1',
          businessName: 'Gás do Bairro',
          approved: false,
          latitude: null,
          longitude: null,
        }),
      },
      sellerProduct: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'seller-product-1',
          inventory: { id: 'inventory-1' },
        }),
      },
      inventory: {
        findUnique: jest.fn().mockResolvedValue({ physical: 10, reserved: 4 }),
        update: jest.fn().mockResolvedValue({ physical: 20, reserved: 4 }),
      },
      inventoryMovement: {
        create: jest.fn().mockResolvedValue({
          id: 'movement-1',
          createdAt: new Date('2026-12-27T12:00:00Z'),
        }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'inventory-1' }]),
    };

    prisma = {
      $transaction: jest.fn(async (callback: (client: unknown) => Promise<unknown>) =>
        callback(tx),
      ),
      sellerProfile: {
        findUnique: jest.fn().mockResolvedValue({ id: 'seller-1', approved: true }),
      },
    };

    service = new SellerService(prisma as unknown as PrismaService);
  });

  it('creates a seller application as pending and only adds the SELLER role', async () => {
    const result = await service.onboard('user-1', {
      businessName: '  Gás do Bairro  ',
    });

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { roles: [UserRole.CUSTOMER, UserRole.SELLER] },
    });
    expect(tx.sellerProfile.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-1',
          businessName: 'Gás do Bairro',
          approved: false,
        }),
      }),
    );
    expect(result).toMatchObject({
      businessName: 'Gás do Bairro',
      approved: false,
      status: 'PENDING_APPROVAL',
    });
  });

  it('locks inventory and records an audited stock movement', async () => {
    const result = await service.adjustStock('user-1', 'seller-product-1', {
      quantity: 10,
      reason: 'Reposição recebida',
    });

    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(tx.inventory.update).toHaveBeenCalledWith({
      where: { id: 'inventory-1' },
      data: { physical: { increment: 10 } },
      select: { physical: true, reserved: true },
    });
    expect(tx.inventoryMovement.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          inventoryId: 'inventory-1',
          type: 'RESTOCK',
          quantity: 10,
        }),
      }),
    );
    expect(result).toMatchObject({
      movementId: 'movement-1',
      physical: 20,
      reserved: 4,
      available: 16,
    });
  });

  it('prevents physical stock from dropping below reserved stock', async () => {
    tx.inventory.findUnique.mockResolvedValue({ physical: 10, reserved: 8 });

    await expect(
      service.adjustStock('user-1', 'seller-product-1', {
        quantity: -3,
        reason: 'Correcção de inventário',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(tx.inventory.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it('rejects zero stock adjustments', async () => {
    await expect(
      service.adjustStock('user-1', 'seller-product-1', {
        quantity: 0,
        reason: 'Sem alterações',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
