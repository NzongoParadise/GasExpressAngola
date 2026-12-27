import { Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminSellerService } from './admin-seller.service';

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin/sellers')
@UseGuards(AuthSessionGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminSellerController {
  constructor(private readonly adminSellerService: AdminSellerService) {}

  @Get('pending')
  listPendingSellers() {
    return this.adminSellerService.listPendingSellers();
  }

  @Post(':sellerId/approve')
  approveSeller(
    @Param('sellerId') sellerId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminSellerService.approveSeller(sellerId, request.user!.id);
  }
}
