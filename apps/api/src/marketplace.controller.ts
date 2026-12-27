import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma/prisma.service';

const availableQuantity = (physical: number, reserved: number): number =>
  Math.max(physical - reserved, 0);

@ApiTags('marketplace')
@Controller('sellers')
export class MarketplaceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list() {
    const sellers = await this.prisma.sellerProfile.findMany({
      where: { approved: true },
      orderBy: { businessName: 'asc' },
      select: {
        id: true,
        businessName: true,
        latitude: true,
        longitude: true,
        sellerProducts: {
          where: { product: { active: true } },
          select: {
            inventory: {
              select: { physical: true, reserved: true },
            },
          },
        },
      },
    });

    return sellers.map((seller) => ({
      id: seller.id,
      name: seller.businessName,
      latitude: seller.latitude?.toString() ?? null,
      longitude: seller.longitude?.toString() ?? null,
      hasAvailableStock: seller.sellerProducts.some((item) => {
        const physical = item.inventory?.physical ?? 0;
        const reserved = item.inventory?.reserved ?? 0;
        return availableQuantity(physical, reserved) > 0;
      }),
    }));
  }

  @Get('featured')
  async featured() {
    const sellers = await this.prisma.sellerProfile.findMany({
      where: { approved: true },
      orderBy: { businessName: 'asc' },
      take: 20,
      select: {
        id: true,
        businessName: true,
        latitude: true,
        longitude: true,
        sellerProducts: {
          where: { product: { active: true } },
          orderBy: { product: { name: 'asc' } },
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
        },
      },
    });

    return sellers.map((seller) => ({
      id: seller.id,
      name: seller.businessName,
      latitude: seller.latitude?.toString() ?? null,
      longitude: seller.longitude?.toString() ?? null,
      products: seller.sellerProducts.map((item) => {
        const physical = item.inventory?.physical ?? 0;
        const reserved = item.inventory?.reserved ?? 0;
        const quantity = availableQuantity(physical, reserved);

        return {
          id: item.product.id,
          sellerProductId: item.id,
          name: item.product.name,
          capacityKg: item.product.capacityKg.toString(),
          price: item.price.toString(),
          availableQuantity: quantity,
          available: quantity > 0,
          stockLabel: quantity > 0 ? 'Disponível' : 'Sem stock',
        };
      }),
    }));
  }
}
