import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';

const sellers = [
  { id: 'seller-1', name: 'Posto Central', province: 'Luanda', distanceKm: 1.2, open: true },
  { id: 'seller-2', name: 'Super Gás Talatona', province: 'Luanda', distanceKm: 3.8, open: true },
];

@ApiTags('marketplace')
@Controller('sellers')
export class MarketplaceController {
  @Get()
  list(@Query('province') province?: string) {
    return sellers.filter((seller) => !province || seller.province === province);
  }

  @Get('featured')
  featured() {
    return sellers.map((seller) => ({
      ...seller,
      products: [
        { id: 'gas-12', name: 'Gás 12kg', capacityKg: 12, price: 10000, stockLabel: 'Mais de 100' },
        { id: 'gas-6', name: 'Gás 6kg', capacityKg: 6, price: 6000, stockLabel: '10–20' },
      ],
    }));
  }
}
