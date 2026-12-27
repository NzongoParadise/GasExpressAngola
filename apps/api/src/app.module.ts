import { Module } from '@nestjs/common';
import { FinanceModule } from './finance/finance.module';
import { HealthController } from './health.controller';
import { MarketplaceController } from './marketplace.controller';
import { OrdersController } from './orders.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, FinanceModule],
  controllers: [HealthController, MarketplaceController, OrdersController],
})
export class AppModule {}
