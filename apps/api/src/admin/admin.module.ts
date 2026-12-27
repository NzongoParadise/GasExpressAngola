import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminSellerController } from './admin-seller.controller';
import { AdminSellerService } from './admin-seller.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AdminSellerController],
  providers: [AdminSellerService],
})
export class AdminModule {}
