import { BadRequestException, Controller, Get, NotFoundException, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from './prisma/prisma.service';

const availableQuantity = (physical: number, reserved: number): number =>
  Math.max(physical - reserved, 0);

function parsePositiveInteger(
  name: string,
  rawValue: string | undefined,
  defaultValue: number,
  maximum: number,
): number {
  if (rawValue === undefined) return defaultValue;
  if (!/^\d+$/.test(rawValue)) {
    throw new BadRequestException(`${name} must be a positive integer.`);
  }

  const parsed = Number(rawValue);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new BadRequestException(`${name} must be between 1 and ${maximum}.`);
  }

  return parsed;
}

@ApiTags('marketplace')
@Controller('sellers')
export class MarketplaceController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async list(
    @Query('search') search?: string,
    @Query('page') rawPage?: string,
    @Query('pageSize') rawPageSize?: string,
  ) {
    const page = parsePositiveInteger('page', rawPage, 1, 100000);
    const pageSize = parsePositiveInteger('pageSize', rawPageSize, 20, 50);
    const normalizedSearch = search?.trim();
    const where = {
      approved: true,
      ...(normalizedSearch
        ? { businessName: { contains: normalizedSearch, mode: 'insensitive' as const } }
        : {}),
    };

    const [total, sellers] = await this.prisma.$transaction([
      this.prisma.sellerProfile.count({ where }),
      this.prisma.sellerProfile.findMany({
        where,
        orderBy: { businessName: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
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
      }),
    ]);

    return {
      items: sellers.map((seller) => ({
        id: seller.id,
        name: seller.businessName,
        latitude: seller.latitude?.toString() ?? null,
        longitude: seller.longitude?.toString() ?? null,
        hasAvailableStock: seller.sellerProducts.some((item) => {
          const physical = item.inventory?.physical ?? 0;
          const reserved = item.inventory?.reserved ?? 0;
          return availableQuantity(physical, reserved) > 0;
        }),
      })),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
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

  @Get(':sellerId/products')
  async products(@Param('sellerId') sellerId: string) {
    const seller = await this.prisma.sellerProfile.findFirst({
      where: { id: sellerId, approved: true },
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

    if (!seller) {
      throw new NotFoundException('Vendedor não encontrado ou não aprovado.');
    }

    return {
      seller: {
        id: seller.id,
        name: seller.businessName,
        latitude: seller.latitude?.toString() ?? null,
        longitude: seller.longitude?.toString() ?? null,
      },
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
    };
  }
}
