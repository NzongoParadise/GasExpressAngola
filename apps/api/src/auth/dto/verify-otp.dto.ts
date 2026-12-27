import { IsEnum, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { OtpPurpose } from '@prisma/client';

export class VerifyOtpDto {
  @IsString()
  @MinLength(9)
  @MaxLength(24)
  phone!: string;

  @IsEnum(OtpPurpose)
  purpose!: OtpPurpose;

  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;

  @ValidateIf((payload: VerifyOtpDto) => payload.purpose === OtpPurpose.REGISTER)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  unusedNameGuard?: string;
}
