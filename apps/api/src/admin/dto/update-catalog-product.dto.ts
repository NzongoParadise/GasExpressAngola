import { IsBoolean, IsOptional, IsString, Length, Matches } from 'class-validator';

export class UpdateCatalogProductDto {
  @IsOptional()
  @IsString()
  @Length(2, 100)
  name?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,3})?$/)
  capacityKg?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
