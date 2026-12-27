import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCatalogProductDto } from './dto/create-catalog-product.dto';
import { UpdateCatalogProductDto } from './dto/update-catalog-product.dto';

function isPrismaConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error.code === 'P2002' || error.code === 'P2034')
  );
}

@Injectable()
export class AdminCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async listProducts(includeInactive = true) {
    const products = await this.prisma.product.findMany({
      where: includeInactive ? undefined : { active: true },
      orderBy: [{ active: 'desc' }, { name: 'asc' }, { capacityKg: 'asc' }],
      select: {
        id: true,
        name: true,
        capacityKg: true,
        active: true,
        _count: { select: { sellerProducts: true } },
      },
    });

    return products.map((product) => ({
      id: product.id,
      name: product.name,
      capacityKg: product.capacityKg.toString(),
      active: product.active,
      sellerCount: product._count.sellerProducts,
    }));
  }

  async createProduct(adminUserId: string, input: CreateCatalogProductDto) {
    const name = input.name.trim();
    if (name.length < 2) {
      throw new BadRequestException('O nome do produto deve conter pelo menos dois caracteres.');
    }
    const capacityKg = this.parseCapacity(input.capacityKg);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const duplicate = await tx.product.findFirst({
            where: {
              name: { equals: name, mode: 'insensitive' },
              capacityKg,
            },
            select: { id: true },
          });

          if (duplicate) {
            throw new ConflictException('Já existe um produto com este nome e capacidade.');
          }

          const product = await tx.product.create({
            data: { name, capacityKg, active: true },
            select: { id: true, name: true, capacityKg: true, active: true },
          });

          await tx.auditLog.create({
            data: {
              userId: adminUserId,
              action: 'CATALOG_PRODUCT_CREATED',
              entity: 'Product',
              entityId: product.id,
              metadata: {
                name: product.name,
                capacityKg: product.capacityKg.toString(),
              },
            },
          });

          return {
            id: product.id,
            name: product.name,
            capacityKg: product.capacityKg.toString(),
            active: product.active,
            sellerCount: 0,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaConflict(error)) {
        throw new ConflictException('O produto já existe ou está a ser criado em simultâneo.');
      }
      throw error;
    }
  }

  async updateProduct(
    adminUserId: string,
    productId: string,
    input: UpdateCatalogProductDto,
  ) {
    if (
      input.name === undefined &&
      input.capacityKg === undefined &&
      input.active === undefined
    ) {
      throw new BadRequestException('Indique pelo menos um campo para actualizar.');
    }

    if (input.name !== undefined && input.name.trim().length < 2) {
      throw new BadRequestException('O nome do produto deve conter pelo menos dois caracteres.');
    }

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.product.findUnique({
            where: { id: productId },
            select: { id: true, name: true, capacityKg: true, active: true },
          });

          if (!current) {
            throw new NotFoundException('Produto do catálogo não encontrado.');
          }

          const name = input.name?.trim() ?? current.name;
          const capacityKg =
            input.capacityKg === undefined
              ? current.capacityKg
              : this.parseCapacity(input.capacityKg);

          if (input.name !== undefined || input.capacityKg !== undefined) {
            const duplicate = await tx.product.findFirst({
              where: {
                id: { not: productId },
                name: { equals: name, mode: 'insensitive' },
                capacityKg,
              },
              select: { id: true },
            });

            if (duplicate) {
              throw new ConflictException('Já existe outro produto com este nome e capacidade.');
            }
          }

          const product = await tx.product.update({
            where: { id: productId },
            data: {
              name,
              capacityKg,
              ...(input.active !== undefined ? { active: input.active } : {}),
            },
            select: {
              id: true,
              name: true,
              capacityKg: true,
              active: true,
              _count: { select: { sellerProducts: true } },
            },
          });

          await tx.auditLog.create({
            data: {
              userId: adminUserId,
              action: 'CATALOG_PRODUCT_UPDATED',
              entity: 'Product',
              entityId: product.id,
              metadata: {
                changedFields: Object.keys(input),
                active: product.active,
              },
            },
          });

          return {
            id: product.id,
            name: product.name,
            capacityKg: product.capacityKg.toString(),
            active: product.active,
            sellerCount: product._count.sellerProducts,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (isPrismaConflict(error)) {
        throw new ConflictException('O produto já existe ou está a ser actualizado em simultâneo.');
      }
      throw error;
    }
  }

  private parseCapacity(value: string): Prisma.Decimal {
    if (
      typeof value !== 'string' ||
      !/^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/.test(value)
    ) {
      throw new BadRequestException('A capacidade deve ser um valor decimal positivo em kg.');
    }

    const capacity = new Prisma.Decimal(value);
    if (!capacity.greaterThan(0) || capacity.greaterThan(1000)) {
      throw new BadRequestException('A capacidade deve ser superior a zero e não exceder 1000 kg.');
    }

    return capacity;
  }
}
