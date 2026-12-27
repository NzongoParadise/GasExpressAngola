import { IsString, Length, Matches } from 'class-validator';

export class CreateSellerProductDto {
  @IsString()
  @Length(1, 100)
  productId!: string;

  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/)
  price!: string;
}
