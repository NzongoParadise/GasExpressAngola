import { IsString, Length, Matches } from 'class-validator';

export class CreateCatalogProductDto {
  @IsString()
  @Length(2, 100)
  name!: string;

  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/)
  capacityKg!: string;
}
