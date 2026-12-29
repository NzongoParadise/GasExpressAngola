import { PrismaService } from './prisma/prisma.service';
import { MarketplaceController } from './marketplace.controller';

describe('MarketplaceController public stock', () => {
  const seller = {
    id: 'seller-1',
    businessName: 'Gás do Bairro',
    latitude: null,
    longitude: null,
    sellerProducts: [
      {
        id: 'seller-product-1',
        price: { toString: () => '12500' },
        product: {
          id: 'product-1',
          name: 'Botija de gás',
          capacityKg: { toString: () => '13' },
        },
        inventory: { physical: 27, reserved: 4 },
      },
    ],
  };

  let controller: MarketplaceController;
  const prisma = {
    $transaction: jest.fn((queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
    sellerProfile: {
      count: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  const expectNoExactStock = (value: unknown) => {
    expect(JSON.stringify(value)).not.toMatch(
      /"(?:physical|reserved|availableQuantity)"\s*:/,
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.sellerProfile.count.mockResolvedValue(1);
    prisma.sellerProfile.findMany.mockResolvedValue([seller]);
    prisma.sellerProfile.findFirst.mockResolvedValue(seller);
    controller = new MarketplaceController(prisma as unknown as PrismaService);
  });

  it('does not disclose exact stock in the paginated public seller listing', async () => {
    const result = await controller.list();

    expect(result.items[0]).toEqual({
      id: 'seller-1',
      name: 'Gás do Bairro',
      latitude: null,
      longitude: null,
      hasAvailableStock: true,
    });
    expectNoExactStock(result);
  });

  it('does not disclose exact stock in the featured sellers endpoint', async () => {
    const [result] = await controller.featured();

    expect(result.products[0]).toMatchObject({
      available: true,
      stockLabel: 'Disponível',
    });
    expect(result.products[0]).not.toHaveProperty('availableQuantity');
    expectNoExactStock(result);
  });

  it('does not disclose exact stock in a seller product listing', async () => {
    const result = await controller.products('seller-1');

    expect(result.products[0]).toMatchObject({
      available: true,
      stockLabel: 'Disponível',
    });
    expect(result.products[0]).not.toHaveProperty('availableQuantity');
    expectNoExactStock(result);
  });
});
