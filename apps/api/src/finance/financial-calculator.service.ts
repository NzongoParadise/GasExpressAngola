import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export interface FinancialCalculationInput {
  /** Gas/product subtotal in Kz, supplied as a decimal string. */
  goodsSubtotal: string;
  /** Delivery distance in kilometres, supplied as a decimal string. */
  distanceKm: string;
  minimumTransport: string;
  baseTransport: string;
  transportPerKm: string;
  platformCommissionPercent: string;
  courierRetentionPercent: string;
}

export interface FinancialBreakdown {
  goodsSubtotal: string;
  transport: string;
  platformCommission: string;
  courierTransportRetention: string;
  courierEarnings: string;
  customerTotal: string;
}

/**
 * Calculates order totals using decimal arithmetic only.
 * Monetary policy values are explicit inputs; this service invents no tariffs.
 */
@Injectable()
export class FinancialCalculatorService {
  calculate(input: FinancialCalculationInput): FinancialBreakdown {
    const goods = this.nonNegative('goodsSubtotal', input.goodsSubtotal);
    const distance = this.nonNegative('distanceKm', input.distanceKm);
    const minimumTransport = this.nonNegative('minimumTransport', input.minimumTransport);
    const baseTransport = this.nonNegative('baseTransport', input.baseTransport);
    const transportPerKm = this.nonNegative('transportPerKm', input.transportPerKm);
    const commissionRate = this.percentage(
      'platformCommissionPercent',
      input.platformCommissionPercent,
    );
    const retentionRate = this.percentage(
      'courierRetentionPercent',
      input.courierRetentionPercent,
    );

    const transport = Prisma.Decimal.max(
      minimumTransport,
      baseTransport.plus(distance.mul(transportPerKm)),
    );
    const platformCommission = goods.mul(commissionRate).div(100);
    const courierTransportRetention = transport.mul(retentionRate).div(100);
    const courierEarnings = transport.minus(courierTransportRetention);
    const customerTotal = goods.plus(transport).plus(platformCommission);

    return {
      goodsSubtotal: goods.toString(),
      transport: transport.toString(),
      platformCommission: platformCommission.toString(),
      courierTransportRetention: courierTransportRetention.toString(),
      courierEarnings: courierEarnings.toString(),
      customerTotal: customerTotal.toString(),
    };
  }

  private nonNegative(field: string, value: string): Prisma.Decimal {
    if (typeof value !== 'string' || !/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
      throw new BadRequestException(`${field} must be a non-negative decimal string.`);
    }

    return new Prisma.Decimal(value);
  }

  private percentage(field: string, value: string): Prisma.Decimal {
    const rate = this.nonNegative(field, value);
    if (rate.greaterThan(100)) {
      throw new BadRequestException(`${field} must be between 0 and 100.`);
    }

    return rate;
  }
}
