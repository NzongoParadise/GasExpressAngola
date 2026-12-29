import { UnauthorizedException } from '@nestjs/common';
import { OtpPurpose, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OtpDeliveryProvider } from './otp-delivery.provider';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let prisma: PrismaService;
  let provider: { send: jest.Mock };
  let tx: any;
  let issuedChallenge: { id: string; codeHash: string } | undefined;

  beforeEach(() => {
    issuedChallenge = undefined;
    tx = {
      otpChallenge: {
        count: jest.fn().mockResolvedValue(0),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(({ data }: { data: { codeHash: string } }) => {
            issuedChallenge = { id: 'challenge-1', codeHash: data.codeHash };
            return Promise.resolve({ id: 'challenge-1' });
          }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockImplementation(
            ({
              data,
            }: {
              data: { phone: string; name: string; roles: UserRole[] };
            }) =>
              Promise.resolve({
                id: 'user-1',
                phone: data.phone,
                name: data.name,
                active: true,
                roles: data.roles,
              }),
          ),
      },
      authSession: {
        create: jest.fn().mockResolvedValue({ id: 'session-1' }),
      },
      auditLog: {
        create: jest.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };

    prisma = {
      $transaction: jest.fn((operation: unknown) => {
        if (Array.isArray(operation)) return Promise.all(operation);
        return (operation as (client: unknown) => Promise<unknown>)(tx);
      }),
      otpChallenge: {
        findFirst: jest
          .fn()
          .mockImplementation(() => Promise.resolve(issuedChallenge)),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as unknown as PrismaService;

    provider = {
      send: jest
        .fn()
        .mockImplementation((_phone: string, code: string) =>
          Promise.resolve({ debugCode: code }),
        ),
    };

    service = new AuthService(
      prisma,
      provider as unknown as OtpDeliveryProvider,
    );
  });

  afterEach(() => {
    delete process.env.OTP_PEPPER;
  });

  it('normalises Angolan phone numbers to E.164', () => {
    expect(service.normalizePhone('923 456 789')).toBe('+244923456789');
    expect(service.normalizePhone('244923456789')).toBe('+244923456789');
    expect(service.normalizePhone('+244 923 456 789')).toBe('+244923456789');
  });

  it('rejects phone numbers outside the Angolan mobile format', () => {
    expect(() => service.normalizePhone('+351912345678')).toThrow();
    expect(() => service.normalizePhone('12345')).toThrow();
  });

  it('creates a short-lived OTP challenge and returns debug code only from the dev provider', async () => {
    const result = await service.requestOtp({
      phone: '923 456 789',
      purpose: OtpPurpose.REGISTER,
    });

    expect(provider.send).toHaveBeenCalledWith(
      '+244923456789',
      expect.stringMatching(/^\d{6}$/),
      OtpPurpose.REGISTER,
    );
    expect(result.developmentCode).toMatch(/^\d{6}$/);
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(issuedChallenge?.codeHash).not.toContain(result.developmentCode);
  });

  it('enforces per-phone OTP request limits', async () => {
    tx.otpChallenge.count.mockResolvedValue(5);

    await expect(
      service.requestOtp({ phone: '923456789', purpose: OtpPurpose.LOGIN }),
    ).rejects.toMatchObject({
      status: 429,
    });

    expect(provider.send).not.toHaveBeenCalled();
    expect(tx.otpChallenge.create).not.toHaveBeenCalled();
  });

  it('registers only a CUSTOMER role and creates a revocable session after OTP verification', async () => {
    const request = await service.requestOtp({
      phone: '923456789',
      purpose: OtpPurpose.REGISTER,
    });

    const result = await service.verifyOtp({
      phone: '+244923456789',
      purpose: OtpPurpose.REGISTER,
      code: request.developmentCode!,
      name: 'Ana Costa',
    });

    expect(tx.user.create).toHaveBeenCalledWith({
      data: {
        phone: '+244923456789',
        name: 'Ana Costa',
        roles: [UserRole.CUSTOMER],
      },
      select: {
        id: true,
        phone: true,
        name: true,
        active: true,
        roles: true,
      },
    });
    expect(tx.authSession.create).toHaveBeenCalledWith({
      data: {
        tokenHash: expect.any(String),
        userId: 'user-1',
        expiresAt: expect.any(Date),
      },
    });
    expect(result.tokenType).toBe('Bearer');
    expect(result.accessToken.length).toBeGreaterThan(30);
    expect(result.user.roles).toEqual([UserRole.CUSTOMER]);
  });

  it('rejects an incorrect code and increments the attempt counter', async () => {
    const request = await service.requestOtp({
      phone: '923456789',
      purpose: OtpPurpose.LOGIN,
    });

    await expect(
      service.verifyOtp({
        phone: '923456789',
        purpose: OtpPurpose.LOGIN,
        code: request.developmentCode === '000000' ? '000001' : '000000',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(prisma.otpChallenge.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'challenge-1' }),
        data: { attempts: { increment: 1 } },
      }),
    );
  });
});
