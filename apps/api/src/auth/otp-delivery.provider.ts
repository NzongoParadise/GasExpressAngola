import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { OtpPurpose } from '@prisma/client';

export abstract class OtpDeliveryProvider {
  abstract send(
    phone: string,
    code: string,
    purpose: OtpPurpose,
  ): Promise<{ debugCode?: string }>;
}

/**
 * Development-only adapter. Replace this provider with the selected Angolan
 * SMS gateway adapter before production. It never simulates delivery in prod.
 */
@Injectable()
export class DevelopmentOtpDeliveryProvider extends OtpDeliveryProvider {
  async send(
    _phone: string,
    code: string,
    _purpose: OtpPurpose,
  ): Promise<{ debugCode?: string }> {
    if (process.env.NODE_ENV !== 'development') {
      throw new ServiceUnavailableException(
        'O fornecedor de SMS/OTP não está configurado para produção.',
      );
    }

    if (process.env.OTP_DEV_RETURN_CODE !== 'true') {
      throw new ServiceUnavailableException(
        'Configure um fornecedor de SMS ou active OTP_DEV_RETURN_CODE apenas no ambiente local.',
      );
    }

    return { debugCode: code };
  }
}
