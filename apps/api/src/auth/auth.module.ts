import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSessionGuard } from './auth-session.guard';
import {
  DevelopmentOtpDeliveryProvider,
  OtpDeliveryProvider,
} from './otp-delivery.provider';
import { RolesGuard } from './roles.guard';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthSessionGuard,
    RolesGuard,
    {
      provide: OtpDeliveryProvider,
      useClass: DevelopmentOtpDeliveryProvider,
    },
  ],
  exports: [AuthService, AuthSessionGuard, RolesGuard],
})
export class AuthModule {}
