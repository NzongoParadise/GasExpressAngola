import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SaveCustomerAddressDto } from './dto/save-customer-address.dto';
import { CustomerAddressService } from './customer-address.service';

@ApiTags('customer')
@ApiBearerAuth()
@Controller('customer/address')
@UseGuards(AuthSessionGuard, RolesGuard)
@Roles(UserRole.CUSTOMER)
export class CustomerAddressController {
  constructor(
    private readonly customerAddressService: CustomerAddressService,
  ) {}

  @Get()
  getOwnAddress(@Req() request: AuthenticatedRequest) {
    return this.customerAddressService.getOwnAddress(request.user!.id);
  }

  @Put()
  saveOwnAddress(
    @Req() request: AuthenticatedRequest,
    @Body() body: SaveCustomerAddressDto,
  ) {
    return this.customerAddressService.saveOwnAddress(request.user!.id, body);
  }
}
