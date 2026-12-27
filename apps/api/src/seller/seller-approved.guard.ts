import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request';

@Injectable()
export class SellerApprovedGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user?.id) {
      throw new ForbiddenException('É necessária uma sessão de vendedor.');
    }

    const profile = await this.prisma.sellerProfile.findUnique({
      where: { userId: request.user.id },
      select: { id: true, approved: true },
    });

    if (!profile || !profile.approved) {
      throw new ForbiddenException(
        'O perfil de vendedor ainda aguarda aprovação administrativa.',
      );
    }

    return true;
  }
}
