import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminCatalogController } from './admin-catalog.controller';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminSellerController } from './admin-seller.controller';
import { AdminSellerService } from './admin-seller.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AdminSellerController, AdminCatalogController],
  providers: [AdminSellerService, AdminCatalogService],
})
export class AdminModule {}
