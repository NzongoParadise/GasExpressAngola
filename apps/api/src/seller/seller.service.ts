import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CreateSellerProductDto } from './dto/create-seller-product.dto';
import { OnboardSellerDto } from './dto/onboard-seller.dto';
import { UpdateSellerPriceDto } from './dto/update-seller-price.dto';

@Injectable()
export class SellerService {
  constructor(private readonly prisma: PrismaService) {}

  async onboard(userId: string, input: OnboardSellerDto) {
    const businessName = input.businessName.trim();
    const latitude = input.latitude ? new Prisma.Decimal(input.latitude) : null;
    const longitude = input.longitude ? new Prisma.Decimal(input.longitude) : null;

    if ((latitude && !longitude) || (!latitude && longitude)) {
      throw new BadRequestException('Latitude e longitude devem ser fornecidas em conjunto.');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, roles: true, active: true },
        });

        if (!user || !user.active) {
          throw new NotFoundException('Conta activa não encontrada.');
        }

        const existing = await tx.sellerProfile.findUnique({
          where: { userId },
          select: { id: true, approved: true, businessName: true },
        });

        if (existing) {
          throw new ConflictException('Já existe uma candidatura de vendedor para esta conta.');
        }

        const roles = user.roles.includes(UserRole.SELLER)
          ? user.roles
          : [...user.roles, UserRole.SELLER];

        await tx.user.update({
          where: { id: userId },
          data: { roles },
        });

        const profile = await tx.sellerProfile.create({
          data: {
            userId,
            businessName,
            latitude,
            longitude,
            approved: false,
          },
          select: {
            id: true,
            businessName: true,
            approved: true,
            latitude: true,
            longitude: true,
          },
        });

        await tx.auditLog.create({
          data: {
            userId,
            action: 'SELLER_ONBOARDING_SUBMITTED',
            entity: 'SellerProfile',
            entityId: profile.id,
          },
        });

        return {
          id: profile.id,
          businessName: profile.businessName,
          approved: profile.approved,
          status: 'PENDING_APPROVAL' as const,
          latitude: profile.latitude?.toString() ?? null,
          longitude: profile.longitude?.toString() ?? null,
        };
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Já existe uma candidatura de vendedor para esta conta.');
      }

      throw error;
    }
  }

  async getOwnProfile(userId: string) {
    const profile = await this.prisma.sellerProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        businessName: true,
        approved: true,
        latitude: true,
        longitude: true,
      },
    });

    if (!profile) {
      throw new NotFoundException('Ainda não existe uma candidatura de vendedor para esta conta.');
    }

    return {
      ...profile,
      latitude: profile.latitude?.toString() ?? null,
      longitude: profile.longitude?.toString() ?? null,
      status: profile.approved ? 'APPROVED' : 'PENDING_APPROVAL',
    };
  }

  async listProducts(userId: string) {
    const seller = await this.getApprovedSeller(userId);
    const items = await this.prisma.sellerProduct.findMany({
      where: { sellerId: seller.id },
      orderBy: { product: { name: 'asc' } },
      select: {
        id: true,
        price: true,
        product: {
          select: {
            id: true,
            name: true,
            capacityKg: true,
            active: true,
          },
        },
        inventory: {
          select: {
            id: true,
            physical: true,
            reserved: true,
          },
        },
      },
    });

    return items.map((item) => ({
      id: item.id,
      productId: item.product.id,
      name: item.product.name,
      capacityKg: item.product.capacityKg.toString(),
      price: item.price.toString(),
      active: item.product.active,
      stock: {
        physical: item.inventory?.physical ?? 0,
        reserved: item.inventory?.reserved ?? 0,
        available: Math.max(
          (item.inventory?.physical ?? 0) - (item.inventory?.reserved ?? 0),
          0,
        ),
      },
    }));
  }

  async addProduct(userId: string, input: CreateSellerProductDto) {
    const seller = await this.getApprovedSeller(userId);
    const price = this.parsePositivePrice(input.price);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const product = await tx.product.findFirst({
            where: { id: input.productId, active: true },
            select: { id: true },
          });

          if (!product) {
            throw new NotFoundException('Produto não existe ou está inactivo no catálogo.');
          }

          const item = await tx.sellerProduct.create({
            data: {
              sellerId: seller.id,
              productId: product.id,
              price,
              inventory: {
                create: {
                  physical: 0,
                  reserved: 0,
                },
              },
            },
            select: {
              id: true,
              price: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  capacityKg: true,
                },
              },
              inventory: {
                select: { physical: true, reserved: true },
              },
            },
          });

          await tx.auditLog.create({
            data: {
              userId,
              action: 'SELLER_PRODUCT_ADDED',
              entity: 'SellerProduct',
              entityId: item.id,
              metadata: { productId: item.product.id },
            },
          });

          return {
            id: item.id,
            productId: item.product.id,
            name: item.product.name,
            capacityKg: item.product.capacityKg.toString(),
            price: item.price.toString(),
            stock: {
              physical: item.inventory?.physical ?? 0,
              reserved: item.inventory?.reserved ?? 0,
              available: 0,
            },
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException('Este produto já está associado ao seu estabelecimento.');
      }
      throw error;
    }
  }

  async updatePrice(userId: string, sellerProductId: string, input: UpdateSellerPriceDto) {
    const seller = await this.getApprovedSeller(userId);
    const price = this.parsePositivePrice(input.price);

    return this.prisma.$transaction(
      async (tx) => {
        const result = await tx.sellerProduct.updateMany({
          where: { id: sellerProductId, sellerId: seller.id },
          data: { price },
        });

        if (result.count !== 1) {
          throw new NotFoundException('Produto não encontrado neste estabelecimento.');
        }

        const item = await tx.sellerProduct.findUnique({
          where: { id: sellerProductId },
          select: {
            id: true,
            price: true,
            product: { select: { name: true } },
          },
        });

        if (!item) {
          throw new NotFoundException('Produto não encontrado neste estabelecimento.');
        }

        await tx.auditLog.create({
          data: {
            userId,
            action: 'SELLER_PRODUCT_PRICE_UPDATED',
            entity: 'SellerProduct',
            entityId: item.id,
          },
        });

        return {
          id: item.id,
          name: item.product.name,
          price: item.price.toString(),
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  async adjustStock(userId: string, sellerProductId: string, input: AdjustStockDto) {
    if (input.quantity === 0) {
      throw new BadRequestException('A quantidade de ajuste não pode ser zero.');
    }

    const seller = await this.getApprovedSeller(userId);
    return this.prisma.$transaction(
      async (tx) => {
        const sellerProduct = await tx.sellerProduct.findFirst({
          where: { id: sellerProductId, sellerId: seller.id },
          select: {
            id: true,
            inventory: { select: { id: true } },
          },
        });

        if (!sellerProduct?.inventory) {
          throw new NotFoundException('Produto ou inventário não encontrado neste estabelecimento.');
        }

        const inventoryId = sellerProduct.inventory.id;

        await tx.$queryRaw`SELECT "id" FROM "Inventory" WHERE "id" = ${inventoryId} FOR UPDATE`;

        const inventory = await tx.inventory.findUnique({
          where: { id: inventoryId },
          select: { physical: true, reserved: true },
        });

        if (!inventory) {
          throw new NotFoundException('Inventário não encontrado.');
        }

        const nextPhysical = inventory.physical + input.quantity;
        if (nextPhysical < inventory.reserved) {
          throw new BadRequestException(
            'O stock físico não pode ficar abaixo da quantidade reservada.',
          );
        }

        const updated = await tx.inventory.update({
          where: { id: inventoryId },
          data: { physical: { increment: input.quantity } },
          select: { physical: true, reserved: true },
        });

        const createdMovement = await tx.inventoryMovement.create({
          data: {
            inventoryId,
            type: input.quantity > 0 ? 'RESTOCK' : 'ADJUSTMENT',
            quantity: input.quantity,
            reason: input.reason.trim(),
          },
          select: { id: true, createdAt: true },
        });

        await tx.auditLog.create({
          data: {
            userId,
            action: 'SELLER_STOCK_ADJUSTED',
            entity: 'Inventory',
            entityId: inventoryId,
            metadata: {
              sellerProductId,
              quantity: input.quantity,
              reason: input.reason.trim(),
            },
          },
        });

        return {
          movementId: createdMovement.id,
          createdAt: createdMovement.createdAt,
          physical: updated.physical,
          reserved: updated.reserved,
          available: updated.physical - updated.reserved,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async getApprovedSeller(userId: string) {
    const seller = await this.prisma.sellerProfile.findUnique({
      where: { userId },
      select: { id: true, approved: true },
    });

    if (!seller) {
      throw new NotFoundException('Ainda não existe uma candidatura de vendedor.');
    }

    if (!seller.approved) {
      throw new BadRequestException('O estabelecimento ainda aguarda aprovação.');
    }

    return seller;
  }

  private parsePositivePrice(rawPrice: string): Prisma.Decimal {
    if (typeof rawPrice !== 'string' || !/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(rawPrice)) {
      throw new BadRequestException('O preço deve ser um valor decimal válido em Kz.');
    }

    const price = new Prisma.Decimal(rawPrice);
    if (!price.greaterThan(0)) {
      throw new BadRequestException('O preço deve ser superior a zero.');
    }

    return price;
  }
}
