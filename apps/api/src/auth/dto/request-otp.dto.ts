import { IsEnum, IsString, MaxLength, MinLength } from 'class-validator';
import { OtpPurpose } from '@prisma/client';

export class RequestOtpDto {
  @IsString()
  @MinLength(9)
  @MaxLength(24)
  phone!: string;

  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;
}
