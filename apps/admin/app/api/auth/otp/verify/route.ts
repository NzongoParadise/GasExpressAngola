import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  getApiBaseUrl,
} from '../../../../../lib/server-api';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem não permitida.' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { phone?: unknown; code?: unknown };
    if (
      typeof body.phone !== 'string' ||
      typeof body.code !== 'string' ||
      !/^\d{6}$/.test(body.code)
    ) {
      return NextResponse.json(
        { message: 'Telefone e código de seis dígitos são obrigatórios.' },
        { status: 400 },
      );
    }

    const apiUrl = getApiBaseUrl();
    const response = await fetch(apiUrl + '/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        phone: body.phone,
        code: body.code,
        purpose: 'LOGIN',
      }),
      cache: 'no-store',
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      return NextResponse.json(payload, { status: response.status });
    }

    const accessToken =
      typeof payload?.accessToken === 'string' ? payload.accessToken : null;
    const user = payload?.user;

    if (!accessToken || !user || !Array.isArray(user.roles) || !user.roles.includes('ADMIN')) {
      if (accessToken) {
        await fetch(apiUrl + '/auth/logout', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + accessToken },
          cache: 'no-store',
        }).catch(() => undefined);
      }

      return NextResponse.json(
        { message: 'Esta conta não tem permissões de administração.' },
        { status: 403 },
      );
    }

    const requestedExpiry = Date.parse(payload?.expiresAt ?? '');
    const maxAge = Number.isFinite(requestedExpiry)
      ? Math.max(60, Math.min(90 * 24 * 60 * 60, Math.floor((requestedExpiry - Date.now()) / 1000)))
      : 30 * 24 * 60 * 60;

    const result = NextResponse.json({ user });
    result.cookies.set({
      name: ADMIN_SESSION_COOKIE,
      value: accessToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge,
    });

    return result;
  } catch {
    return NextResponse.json(
      { message: 'Não foi possível concluir a autenticação.' },
      { status: 503 },
    );
  }
}
