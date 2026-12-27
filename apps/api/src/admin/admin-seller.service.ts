import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminSellerService {
  constructor(private readonly prisma: PrismaService) {}

  async listPendingSellers() {
    const sellers = await this.prisma.sellerProfile.findMany({
      where: {
        approved: false,
        user: { active: true },
      },
      orderBy: { id: 'asc' },
      select: {
        id: true,
        businessName: true,
        latitude: true,
        longitude: true,
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            createdAt: true,
          },
        },
      },
    });

    return sellers.map((seller) => ({
      id: seller.id,
      businessName: seller.businessName,
      latitude: seller.latitude?.toString() ?? null,
      longitude: seller.longitude?.toString() ?? null,
      owner: seller.user,
      status: 'PENDING_APPROVAL' as const,
    }));
  }

  async approveSeller(sellerId: string, adminUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const seller = await tx.sellerProfile.findFirst({
        where: {
          id: sellerId,
          user: { active: true },
        },
        select: {
          id: true,
          businessName: true,
          approved: true,
          userId: true,
        },
      });

      if (!seller) {
        throw new NotFoundException('Candidatura não encontrada ou conta do vendedor inactiva.');
      }

      if (!seller.approved) {
        await tx.sellerProfile.update({
          where: { id: seller.id },
          data: { approved: true },
        });
      }

      await tx.auditLog.create({
        data: {
          userId: adminUserId,
          action: 'SELLER_APPROVED',
          entity: 'SellerProfile',
          entityId: seller.id,
          metadata: { ownerUserId: seller.userId },
        },
      });

      return {
        id: seller.id,
        businessName: seller.businessName,
        approved: true,
        status: 'APPROVED' as const,
      };
    });
  }
}
