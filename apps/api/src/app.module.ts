import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { MarketplaceController } from './marketplace.controller';
import { OrdersController } from './orders.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [HealthController, MarketplaceController, OrdersController],
})
export class AppModule {}
