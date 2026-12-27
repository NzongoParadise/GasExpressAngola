#!/usr/bin/env node
'use strict';

const { PrismaClient, UserRole } = require('@prisma/client');

const CONFIRMATION = 'I_UNDERSTAND_THIS_CREATES_THE_FIRST_ADMIN';

async function main() {
  const phone = process.argv[2]?.trim();
  if (!/^\+244\d{9}$/.test(phone ?? '')) {
    throw new Error('Uso: pnpm --filter @gas/api db:bootstrap-admin +244923456789');
  }

  if (process.env.ADMIN_BOOTSTRAP_CONFIRM !== CONFIRMATION) {
    throw new Error(
      'Defina ADMIN_BOOTSTRAP_CONFIRM com a frase de confirmação documentada antes de continuar.',
    );
  }

  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL não está definido.');
  }

  const prisma = new PrismaClient();

  try {
    const result = await prisma.$transaction(async (tx) => {
      const existingAdmins = await tx.user.count({
        where: { roles: { has: UserRole.ADMIN } },
      });

      if (existingAdmins > 0) {
        throw new Error(
          'Já existe pelo menos um administrador. O bootstrap inicial é permitido apenas uma vez.',
        );
      }

      const user = await tx.user.findUnique({
        where: { phone },
        select: { id: true, phone: true, name: true, active: true, roles: true },
      });

      if (!user || !user.active) {
        throw new Error(
          'O número não corresponde a uma conta activa. Primeiro crie/verifique a conta por OTP.',
        );
      }

      const roles = [...new Set([...user.roles, UserRole.ADMIN])];
      await tx.user.update({
        where: { id: user.id },
        data: { roles },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: 'INITIAL_ADMIN_BOOTSTRAPPED',
          entity: 'User',
          entityId: user.id,
          metadata: { phone },
        },
      });

      return { id: user.id, phone: user.phone, name: user.name };
    });

    process.stdout.write(
      'Administrador inicial criado com sucesso: ' + result.phone + '\n',
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  process.stderr.write((error instanceof Error ? error.message : String(error)) + '\n');
  process.exitCode = 1;
});
