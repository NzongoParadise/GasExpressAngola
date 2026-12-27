import { IsString, Matches } from 'class-validator';

export class UpdateSellerPriceDto {
  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/)
  price!: string;
}
