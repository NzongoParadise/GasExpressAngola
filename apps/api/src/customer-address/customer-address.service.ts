import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SaveCustomerAddressDto } from './dto/save-customer-address.dto';

const customerAddressSelect = {
  id: true,
  municipality: true,
  neighborhood: true,
  reference: true,
  latitude: true,
  longitude: true,
} as const;

type CustomerAddressRecord = {
  id: string;
  municipality: string;
  neighborhood: string;
  reference: string;
  latitude: Prisma.Decimal | null;
  longitude: Prisma.Decimal | null;
};

export interface CustomerAddressResponse {
  id: string;
  municipality: string;
  neighborhood: string;
  reference: string;
  latitude: string | null;
  longitude: string | null;
}

@Injectable()
export class CustomerAddressService {
  constructor(private readonly prisma: PrismaService) {}

  async getOwnAddress(userId: string): Promise<CustomerAddressResponse | null> {
    const address = await this.prisma.customerAddress.findUnique({
      where: { userId },
      select: customerAddressSelect,
    });

    return address ? this.toResponse(address) : null;
  }

  async saveOwnAddress(
    userId: string,
    input: SaveCustomerAddressDto,
  ): Promise<CustomerAddressResponse> {
    const hasLatitude = input.latitude !== undefined && input.latitude !== null;
    const hasLongitude =
      input.longitude !== undefined && input.longitude !== null;

    if (hasLatitude !== hasLongitude) {
      throw new BadRequestException(
        'Latitude e longitude devem ser fornecidas em conjunto.',
      );
    }

    const latitude = hasLatitude ? new Prisma.Decimal(input.latitude!) : null;
    const longitude = hasLongitude
      ? new Prisma.Decimal(input.longitude!)
      : null;

    if (
      (latitude && (latitude.lessThan(-90) || latitude.greaterThan(90))) ||
      (longitude && (longitude.lessThan(-180) || longitude.greaterThan(180)))
    ) {
      throw new BadRequestException(
        'As coordenadas estão fora dos limites válidos.',
      );
    }

    const address = await this.prisma.customerAddress.upsert({
      where: { userId },
      create: {
        userId,
        municipality: input.municipality,
        neighborhood: input.neighborhood,
        reference: input.reference,
        latitude,
        longitude,
      },
      update: {
        municipality: input.municipality,
        neighborhood: input.neighborhood,
        reference: input.reference,
        latitude,
        longitude,
      },
      select: customerAddressSelect,
    });

    return this.toResponse(address);
  }

  private toResponse(address: CustomerAddressRecord): CustomerAddressResponse {
    return {
      id: address.id,
      municipality: address.municipality,
      neighborhood: address.neighborhood,
      reference: address.reference,
      latitude: address.latitude?.toString() ?? null,
      longitude: address.longitude?.toString() ?? null,
    };
  }
}
