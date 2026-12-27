import { Module } from '@nestjs/common';
import { FinancialCalculatorService } from './financial-calculator.service';

@Module({
  providers: [FinancialCalculatorService],
  exports: [FinancialCalculatorService],
})
export class FinanceModule {}
