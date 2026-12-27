import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdminCatalogService } from './admin-catalog.service';
import { CreateCatalogProductDto } from './dto/create-catalog-product.dto';
import { UpdateCatalogProductDto } from './dto/update-catalog-product.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Controller('admin/catalog/products')
@UseGuards(AuthSessionGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminCatalogController {
  constructor(private readonly catalogService: AdminCatalogService) {}

  @Get()
  listProducts(@Query('includeInactive') includeInactive?: string) {
    return this.catalogService.listProducts(includeInactive !== 'false');
  }

  @Post()
  createProduct(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateCatalogProductDto,
  ) {
    return this.catalogService.createProduct(request.user!.id, body);
  }

  @Patch(':productId')
  updateProduct(
    @Req() request: AuthenticatedRequest,
    @Param('productId') productId: string,
    @Body() body: UpdateCatalogProductDto,
  ) {
    return this.catalogService.updateProduct(request.user!.id, productId, body);
  }
}
