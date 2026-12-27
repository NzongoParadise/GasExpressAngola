import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  @Post()
  create(@Body() body: Record<string, unknown>) {
    return {
      id: randomUUID(),
      status: 'PENDING_SELLER',
      source: body.source ?? 'CUSTOMER',
      financialBreakdown: {
        subtotal: 10000,
        transport: 1500,
        appFee: 500,
        total: 12000,
      },
      createdAt: new Date().toISOString(),
    };
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return { id, status: 'PENDING_SELLER', deliveryStatus: 'PENDING_ASSIGNMENT' };
  }
}
