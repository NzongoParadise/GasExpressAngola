import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { OtpPurpose, UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import { CreateSellerProductDto } from './dto/create-seller-product.dto';
import { OnboardSellerDto } from './dto/onboard-seller.dto';
import { UpdateSellerPriceDto } from './dto/update-seller-price.dto';
import { SellerApprovedGuard } from './seller-approved.guard';
import { SellerService } from './seller.service';

@ApiTags('seller')
@ApiBearerAuth()
@Controller('seller')
export class SellerController {
  constructor(private readonly sellerService: SellerService) {}

  @Post('onboarding')
  @UseGuards(AuthSessionGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  onboard(
    @Req() request: AuthenticatedRequest,
    @Body() body: OnboardSellerDto,
  ) {
    return this.sellerService.onboard(request.user!.id, body);
  }

  @Get('profile')
  @UseGuards(AuthSessionGuard)
  getOwnProfile(@Req() request: AuthenticatedRequest) {
    return this.sellerService.getOwnProfile(request.user!.id);
  }

  @Get('products')
  @UseGuards(AuthSessionGuard, RolesGuard, SellerApprovedGuard)
  @Roles(UserRole.SELLER)
  listProducts(@Req() request: AuthenticatedRequest) {
    return this.sellerService.listProducts(request.user!.id);
  }

  @Post('products')
  @UseGuards(AuthSessionGuard, RolesGuard, SellerApprovedGuard)
  @Roles(UserRole.SELLER)
  addProduct(
    @Req() request: AuthenticatedRequest,
    @Body() body: CreateSellerProductDto,
  ) {
    return this.sellerService.addProduct(request.user!.id, body);
  }

  @Patch('products/:id/price')
  @UseGuards(AuthSessionGuard, RolesGuard, SellerApprovedGuard)
  @Roles(UserRole.SELLER)
  updatePrice(
    @Req() request: AuthenticatedRequest,
    @Param('id') sellerProductId: string,
    @Body() body: UpdateSellerPriceDto,
  ) {
    return this.sellerService.updatePrice(request.user!.id, sellerProductId, body);
  }

  @Post('products/:id/stock')
  @UseGuards(AuthSessionGuard, RolesGuard, SellerApprovedGuard)
  @Roles(UserRole.SELLER)
  adjustStock(
    @Req() request: AuthenticatedRequest,
    @Param('id') sellerProductId: string,
    @Body() body: AdjustStockDto,
  ) {
    return this.sellerService.adjustStock(request.user!.id, sellerProductId, body);
  }
}
