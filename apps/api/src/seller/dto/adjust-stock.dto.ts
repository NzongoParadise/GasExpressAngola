import { IsInt, IsString, Length, Max, Min } from 'class-validator';

export class AdjustStockDto {
  @IsInt()
  @Min(-100000)
  @Max(100000)
  quantity!: number;

  @IsString()
  @Length(3, 160)
  reason!: string;
}
