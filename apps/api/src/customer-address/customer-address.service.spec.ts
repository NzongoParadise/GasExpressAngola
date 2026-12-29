import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SaveCustomerAddressDto } from './dto/save-customer-address.dto';
import { CustomerAddressService } from './customer-address.service';

describe('CustomerAddressService', () => {
  let service: CustomerAddressService;
  let prisma: {
    customerAddress: {
      findUnique: jest.Mock;
      upsert: jest.Mock;
    };
  };

  const savedAddress = {
    id: 'address-1',
    municipality: 'Luanda',
    neighborhood: 'Maianga',
    reference: 'Portão azul',
    latitude: new Prisma.Decimal('-8.839'),
    longitude: new Prisma.Decimal('13.289'),
  };

  beforeEach(() => {
    prisma = {
      customerAddress: {
        findUnique: jest.fn().mockResolvedValue(savedAddress),
        upsert: jest.fn().mockResolvedValue(savedAddress),
      },
    };
    service = new CustomerAddressService(prisma as unknown as PrismaService);
  });

  it('reads only the authenticated customer address', async () => {
    await expect(service.getOwnAddress('customer-1')).resolves.toEqual({
      id: 'address-1',
      municipality: 'Luanda',
      neighborhood: 'Maianga',
      reference: 'Portão azul',
      latitude: '-8.839',
      longitude: '13.289',
    });

    expect(prisma.customerAddress.findUnique).toHaveBeenCalledWith({
      where: { userId: 'customer-1' },
      select: expect.any(Object),
    });
  });

  it('upserts one address under the authenticated customer, not a client-supplied owner', async () => {
    const input: SaveCustomerAddressDto = {
      municipality: 'Luanda',
      neighborhood: 'Maianga',
      reference: 'Portão azul',
      latitude: '-8.839',
      longitude: '13.289',
    };

    await service.saveOwnAddress('customer-1', input);

    expect(prisma.customerAddress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'customer-1' },
        create: expect.objectContaining({
          userId: 'customer-1',
          municipality: 'Luanda',
        }),
        update: expect.objectContaining({ municipality: 'Luanda' }),
        select: expect.any(Object),
      }),
    );
    expect(
      prisma.customerAddress.upsert.mock.calls[0][0].create,
    ).not.toHaveProperty('id');
  });

  it('allows a manually entered address without fabricated coordinates', async () => {
    const input: SaveCustomerAddressDto = {
      municipality: 'Luanda',
      neighborhood: 'Maianga',
      reference: 'Portão azul',
    };

    await service.saveOwnAddress('customer-1', input);

    expect(prisma.customerAddress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ latitude: null, longitude: null }),
        update: expect.objectContaining({ latitude: null, longitude: null }),
      }),
    );
  });

  it.each([
    { latitude: '-8.839', longitude: undefined },
    { latitude: '90.00000001', longitude: '13.289' },
    { latitude: '-8.839', longitude: '180.00000001' },
  ])(
    'rejects invalid coordinates: $latitude, $longitude',
    async (coordinates) => {
      await expect(
        service.saveOwnAddress('customer-1', {
          municipality: 'Luanda',
          neighborhood: 'Maianga',
          reference: 'Portão azul',
          ...coordinates,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.customerAddress.upsert).not.toHaveBeenCalled();
    },
  );
});
