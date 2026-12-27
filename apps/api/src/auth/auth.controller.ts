import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthenticatedRequest } from './authenticated-request';
import { AuthSessionGuard } from './auth-session.guard';
import { AuthService } from './auth.service';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('otp/request')
  @HttpCode(200)
  @ApiResponse({ status: 200, description: 'Código solicitado, quando o canal de entrega estiver disponível.' })
  @ApiResponse({ status: 429, description: 'Limite de pedidos atingido.' })
  @ApiResponse({ status: 503, description: 'Fornecedor de SMS/OTP não configurado.' })
  requestOtp(@Body() body: RequestOtpDto) {
    return this.authService.requestOtp(body);
  }

  @Post('otp/verify')
  @HttpCode(200)
  @ApiResponse({ status: 200, description: 'Código validado e sessão criada.' })
  verifyOtp(@Body() body: VerifyOtpDto) {
    return this.authService.verifyOtp(body);
  }

  @Get('me')
  @UseGuards(AuthSessionGuard)
  @ApiBearerAuth()
  getMe(@Req() request: AuthenticatedRequest) {
    return { user: request.user };
  }

  @Post('logout')
  @HttpCode(200)
  @UseGuards(AuthSessionGuard)
  @ApiBearerAuth()
  logout(@Req() request: AuthenticatedRequest) {
    return this.authService.revokeSession(
      request.authSessionId!,
      request.user!.id,
    );
  }
}
