import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { FinanceModule } from './finance/finance.module';
import { HealthController } from './health.controller';
import { MarketplaceController } from './marketplace.controller';
import { OrdersController } from './orders.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, FinanceModule, AuthModule],
  controllers: [HealthController, MarketplaceController, OrdersController],
})
export class AppModule {}
