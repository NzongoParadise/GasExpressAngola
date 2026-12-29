import { Module } from '@nestjs/common';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { PublicCatalogController } from './catalog.controller';
import { CustomerAddressModule } from './customer-address/customer-address.module';
import { FinanceModule } from './finance/finance.module';
import { HealthController } from './health.controller';
import { MarketplaceController } from './marketplace.controller';
import { OrdersController } from './orders.controller';
import { PrismaModule } from './prisma/prisma.module';
import { SellerModule } from './seller/seller.module';

@Module({
  imports: [
    PrismaModule,
    FinanceModule,
    AuthModule,
    SellerModule,
    AdminModule,
    CustomerAddressModule,
  ],
  controllers: [
    HealthController,
    MarketplaceController,
    OrdersController,
    PublicCatalogController,
  ],
})
export class AppModule {}
