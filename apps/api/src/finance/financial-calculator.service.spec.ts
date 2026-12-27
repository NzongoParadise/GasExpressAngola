import { BadRequestException } from '@nestjs/common';
import { FinancialCalculatorService } from './financial-calculator.service';

describe('FinancialCalculatorService', () => {
  const calculator = new FinancialCalculatorService();

  it('calculates transport, platform commission and courier retention with decimal arithmetic', () => {
    const result = calculator.calculate({
      goodsSubtotal: '10000',
      distanceKm: '3.5',
      minimumTransport: '500',
      baseTransport: '1000',
      transportPerKm: '100',
      platformCommissionPercent: '5',
      courierRetentionPercent: '10',
    });

    expect(result).toEqual({
      goodsSubtotal: '10000',
      transport: '1350',
      platformCommission: '500',
      courierTransportRetention: '135',
      courierEarnings: '1215',
      customerTotal: '11850',
    });
  });

  it('uses the minimum transport tariff when the distance formula is lower', () => {
    const result = calculator.calculate({
      goodsSubtotal: '7500',
      distanceKm: '1',
      minimumTransport: '1500',
      baseTransport: '200',
      transportPerKm: '100',
      platformCommissionPercent: '0',
      courierRetentionPercent: '0',
    });

    expect(result.transport).toBe('1500');
    expect(result.customerTotal).toBe('9000');
  });

  it('rejects JavaScript numbers to prevent binary floating point money inputs', () => {
    expect(() =>
      calculator.calculate({
        goodsSubtotal: 10000 as unknown as string,
        distanceKm: '1',
        minimumTransport: '0',
        baseTransport: '0',
        transportPerKm: '0',
        platformCommissionPercent: '0',
        courierRetentionPercent: '0',
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects percentages above 100', () => {
    expect(() =>
      calculator.calculate({
        goodsSubtotal: '10000',
        distanceKm: '1',
        minimumTransport: '0',
        baseTransport: '0',
        transportPerKm: '0',
        platformCommissionPercent: '100.01',
        courierRetentionPercent: '0',
      }),
    ).toThrow(BadRequestException);
  });
});
