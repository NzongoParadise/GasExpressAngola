import {
  BadRequestException,
  ConflictException,
  Injectable,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { OtpPurpose, Prisma, UserRole } from '@prisma/client';
import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { OtpDeliveryProvider } from './otp-delivery.provider';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_REQUESTS_PER_WINDOW = 5;
const OTP_MAX_ATTEMPTS = 5;
const DEFAULT_SESSION_DAYS = 30;

export interface RequestOtpInput {
  phone: string;
  purpose: OtpPurpose;
}

export interface VerifyOtpInput {
  phone: string;
  purpose: OtpPurpose;
  code: string;
  name?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly otpDelivery: OtpDeliveryProvider,
  ) {}

  normalizePhone(rawPhone: string): string {
    if (typeof rawPhone !== 'string') {
      throw new BadRequestException('Número de telefone inválido.');
    }

    const compact = rawPhone.trim().replace(/[\s().-]/g, '');
    let normalized = compact;

    if (/^\d{9}$/.test(compact)) {
      normalized = `+244${compact}`;
    } else if (/^244\d{9}$/.test(compact)) {
      normalized = `+${compact}`;
    }

    if (!/^\+244\d{9}$/.test(normalized)) {
      throw new BadRequestException(
        'Use um número móvel angolano com indicativo +244 e nove dígitos.',
      );
    }

    return normalized;
  }

  async requestOtp(input: RequestOtpInput) {
    const phone = this.normalizePhone(input.phone);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
    const code = randomInt(100000, 1000000).toString();
    const codeHash = this.hashOtp(phone, input.purpose, code);

    let challenge: { id: string };
    try {
      challenge = await this.prisma.$transaction(
        async (tx) => {
          const windowStart = new Date(now.getTime() - OTP_WINDOW_MS);
          const recentRequests = await tx.otpChallenge.count({
            where: {
              phone,
              purpose: input.purpose,
              createdAt: { gte: windowStart },
            },
          });

          if (recentRequests >= OTP_MAX_REQUESTS_PER_WINDOW) {
            throw new HttpException(
              'Limite de pedidos de código atingido. Tente novamente mais tarde.',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }

          const latest = await tx.otpChallenge.findFirst({
            where: { phone, purpose: input.purpose },
            orderBy: { createdAt: 'desc' },
            select: { createdAt: true },
          });

          if (latest && now.getTime() - latest.createdAt.getTime() < OTP_COOLDOWN_MS) {
            throw new HttpException(
              'Aguarde um minuto antes de pedir outro código.',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }

          return tx.otpChallenge.create({
            data: {
              phone,
              purpose: input.purpose,
              codeHash,
              expiresAt,
            },
            select: { id: true },
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2034'
      ) {
        throw new HttpException(
          'Já existe um pedido de código em processamento. Tente novamente.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw error;
    }

    try {
      const delivery = await this.otpDelivery.send(phone, code, input.purpose);
      return {
        message: 'Se o número estiver elegível, receberá um código de confirmação.',
        expiresAt,
        ...(delivery.debugCode ? { developmentCode: delivery.debugCode } : {}),
      };
    } catch (error) {
      await this.prisma.otpChallenge.deleteMany({ where: { id: challenge.id } });
      throw error;
    }
  }

  async verifyOtp(input: VerifyOtpInput) {
    const phone = this.normalizePhone(input.phone);
    const now = new Date();

    if (input.purpose === OtpPurpose.REGISTER && !input.name?.trim()) {
      throw new BadRequestException('O nome é obrigatório para criar uma conta.');
    }

    const challenge = await this.prisma.otpChallenge.findFirst({
      where: {
        phone,
        purpose: input.purpose,
        consumedAt: null,
        expiresAt: { gt: now },
        attempts: { lt: OTP_MAX_ATTEMPTS },
      },
      orderBy: { createdAt: 'desc' },
      select: { id: true, codeHash: true },
    });

    if (!challenge || !this.matchesOtp(challenge.codeHash, this.hashOtp(phone, input.purpose, input.code))) {
      if (challenge) {
        await this.prisma.otpChallenge.updateMany({
          where: {
            id: challenge.id,
            consumedAt: null,
            attempts: { lt: OTP_MAX_ATTEMPTS },
          },
          data: { attempts: { increment: 1 } },
        });
      }

      throw new UnauthorizedException('Código inválido, expirado ou já utilizado.');
    }

    const accessToken = randomBytes(32).toString('base64url');
    const tokenHash = createHash('sha256').update(accessToken).digest('hex');
    const sessionDays = this.getSessionDays();
    const sessionExpiresAt = new Date(now.getTime() + sessionDays * 24 * 60 * 60 * 1000);

    const user = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.otpChallenge.updateMany({
        where: {
          id: challenge.id,
          consumedAt: null,
          expiresAt: { gt: now },
          attempts: { lt: OTP_MAX_ATTEMPTS },
        },
        data: { consumedAt: now },
      });

      if (claimed.count !== 1) {
        throw new UnauthorizedException('Código inválido, expirado ou já utilizado.');
      }

      let currentUser = await tx.user.findUnique({
        where: { phone },
        select: {
          id: true,
          phone: true,
          name: true,
          active: true,
          roles: true,
        },
      });

      if (input.purpose === OtpPurpose.REGISTER) {
        if (currentUser) {
          throw new ConflictException('Já existe uma conta associada a este número.');
        }

        currentUser = await tx.user.create({
          data: {
            phone,
            name: input.name!.trim(),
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

        await tx.auditLog.create({
          data: {
            userId: currentUser.id,
            action: 'AUTH_REGISTER',
            entity: 'User',
            entityId: currentUser.id,
          },
        });
      } else {
        if (!currentUser || !currentUser.active) {
          throw new UnauthorizedException('Não existe uma conta activa para este número.');
        }

        await tx.auditLog.create({
          data: {
            userId: currentUser.id,
            action: 'AUTH_LOGIN',
            entity: 'User',
            entityId: currentUser.id,
          },
        });
      }

      await tx.authSession.create({
        data: {
          tokenHash,
          userId: currentUser.id,
          expiresAt: sessionExpiresAt,
        },
      });

      return currentUser;
    });

    return {
      accessToken,
      tokenType: 'Bearer' as const,
      expiresAt: sessionExpiresAt,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        roles: user.roles,
      },
    };
  }

  async revokeSession(sessionId: string, userId: string) {
    const now = new Date();
    const [revoked] = await this.prisma.$transaction([
      this.prisma.authSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      this.prisma.auditLog.create({
        data: {
          userId,
          action: 'AUTH_LOGOUT',
          entity: 'AuthSession',
          entityId: sessionId,
        },
      }),
    ]);

    return { revoked: revoked.count > 0 };
  }

  private hashOtp(phone: string, purpose: OtpPurpose, code: string): string {
    return createHmac('sha256', this.getOtpPepper())
      .update(`${phone}:${purpose}:${code}`)
      .digest('hex');
  }

  private matchesOtp(expectedHex: string, actualHex: string): boolean {
    const expected = Buffer.from(expectedHex, 'hex');
    const actual = Buffer.from(actualHex, 'hex');
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  }

  private getOtpPepper(): string {
    const pepper = process.env.OTP_PEPPER;
    const validPepper =
      !!pepper && pepper.length >= 32 && !pepper.startsWith('REPLACE_');

    if (validPepper) return pepper;

    if (process.env.NODE_ENV === 'test') {
      return 'gas-express-test-only-otp-pepper';
    }

    throw new ServiceUnavailableException(
      'Configure OTP_PEPPER com um segredo aleatório de pelo menos 32 caracteres.',
    );
  }

  private getSessionDays(): number {
    const configured = Number(process.env.AUTH_SESSION_DAYS ?? DEFAULT_SESSION_DAYS);
    if (!Number.isSafeInteger(configured) || configured < 1 || configured > 90) {
      throw new ServiceUnavailableException('AUTH_SESSION_DAYS deve estar entre 1 e 90.');
    }

    return configured;
  }
}
