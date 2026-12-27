import { Controller, Get, NotImplementedException, Param, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  @Post()
  @ApiResponse({
    status: 501,
    description: 'Order creation is disabled until authentication, stock reservation and persistence are implemented.',
  })
  create() {
    throw new NotImplementedException(
      'A criação de encomendas estará disponível após a implementação de autenticação, reserva transaccional de stock e persistência.',
    );
  }

  @Get(':id')
  @ApiResponse({
    status: 501,
    description: 'Order lookup is disabled until authenticated ownership checks are implemented.',
  })
  findOne(@Param('id') _id: string) {
    throw new NotImplementedException(
      'A consulta de encomendas estará disponível após a implementação de autenticação e verificação de propriedade.',
    );
  }
}
