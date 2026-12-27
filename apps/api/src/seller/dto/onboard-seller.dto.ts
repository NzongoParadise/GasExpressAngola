import { IsOptional, IsString, Length, Matches } from 'class-validator';

export class OnboardSellerDto {
  @IsString()
  @Length(2, 120)
  businessName!: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?(?:90|[0-8]?\d)(?:\.\d{1,8})?$/)
  latitude?: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?(?:180|1[0-7]\d|\d?\d)(?:\.\d{1,8})?$/)
  longitude?: string;
}
