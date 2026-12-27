import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SellerApprovedGuard } from './seller-approved.guard';
import { SellerController } from './seller.controller';
import { SellerService } from './seller.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [SellerController],
  providers: [SellerService, SellerApprovedGuard],
  exports: [SellerService],
})
export class SellerModule {}
