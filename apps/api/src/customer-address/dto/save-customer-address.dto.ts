import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, Matches } from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class SaveCustomerAddressDto {
  @Transform(trimString)
  @IsString()
  @Length(2, 80)
  municipality!: string;

  @Transform(trimString)
  @IsString()
  @Length(2, 80)
  neighborhood!: string;

  @Transform(trimString)
  @IsString()
  @Length(2, 160)
  reference!: string;

  @IsOptional()
  @IsString()
  @Matches(/^-?\d{1,3}(?:\.\d{1,8})?$/)
  latitude?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^-?\d{1,3}(?:\.\d{1,8})?$/)
  longitude?: string | null;
}
