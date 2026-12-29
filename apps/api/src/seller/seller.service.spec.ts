import { BadRequestException, NotFoundException } from '@nestjs/common';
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
      product: {
        findFirst: jest.fn().mockResolvedValue({ id: 'product-global-1' }),
      },
      sellerProduct: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'seller-product-1',
          inventory: { id: 'inventory-1' },
        }),
        create: jest.fn().mockResolvedValue({
          id: 'seller-product-1',
          price: { toString: () => '12500' },
          product: {
            id: 'product-global-1',
            name: 'Botija de gás',
            capacityKg: { toString: () => '13' },
          },
          inventory: { physical: 0, reserved: 0 },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUnique: jest.fn().mockResolvedValue({
          id: 'seller-product-1',
          price: { toString: () => '13000' },
          product: { name: 'Botija de gás' },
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
      $transaction: jest.fn(
        async (callback: (client: unknown) => Promise<unknown>) => callback(tx),
      ),
      sellerProfile: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'seller-1', approved: true }),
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

  it('associates an active catalog product and writes audit in one transaction', async () => {
    const result = await service.addProduct('user-1', {
      productId: 'product-global-1',
      price: '12500',
    });

    expect(tx.product.findFirst).toHaveBeenCalledWith({
      where: { id: 'product-global-1', active: true },
      select: { id: true },
    });
    expect(tx.sellerProduct.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sellerId: 'seller-1',
          productId: 'product-global-1',
          price: expect.any(Object),
          inventory: { create: { physical: 0, reserved: 0 } },
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'SELLER_PRODUCT_ADDED',
          entity: 'SellerProduct',
          entityId: 'seller-product-1',
        }),
      }),
    );
    expect(result).toMatchObject({
      id: 'seller-product-1',
      name: 'Botija de gás',
      price: '12500',
      stock: { physical: 0, reserved: 0, available: 0 },
    });
  });

  it('updates seller price and audits within the same transaction', async () => {
    const result = await service.updatePrice('user-1', 'seller-product-1', {
      price: '13000',
    });

    expect(tx.sellerProduct.updateMany).toHaveBeenCalledWith({
      where: { id: 'seller-product-1', sellerId: 'seller-1' },
      data: { price: expect.any(Object) },
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'SELLER_PRODUCT_PRICE_UPDATED',
          entityId: 'seller-product-1',
        }),
      }),
    );
    expect(result).toEqual({
      id: 'seller-product-1',
      name: 'Botija de gás',
      price: '13000',
    });
  });

  it('does not update or audit a product owned by another seller', async () => {
    tx.sellerProduct.updateMany.mockResolvedValue({ count: 0 });

    await expect(
      service.updatePrice('user-1', 'other-seller-product', { price: '13000' }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.sellerProduct.updateMany).toHaveBeenCalledWith({
      where: { id: 'other-seller-product', sellerId: 'seller-1' },
      data: { price: expect.any(Object) },
    });
    expect(tx.sellerProduct.findUnique).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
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

  it('does not change stock or audit a product owned by another seller', async () => {
    tx.sellerProduct.findFirst.mockResolvedValue(null);

    await expect(
      service.adjustStock('user-1', 'other-seller-product', {
        quantity: 10,
        reason: 'Reposição recebida',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect(tx.inventory.findUnique).not.toHaveBeenCalled();
    expect(tx.inventory.update).not.toHaveBeenCalled();
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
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
