import { NextRequest, NextResponse } from 'next/server';
import { getApiBaseUrl } from '../../../../../lib/server-api';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem não permitida.' }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { phone?: unknown };
    if (typeof body.phone !== 'string' || body.phone.trim().length < 9) {
      return NextResponse.json(
        { message: 'Indique um número de telefone válido.' },
        { status: 400 },
      );
    }

    const response = await fetch(getApiBaseUrl() + '/auth/otp/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ phone: body.phone, purpose: 'LOGIN' }),
      cache: 'no-store',
    });

    const payload = await response.json().catch(() => ({}));
    if (process.env.NODE_ENV === 'production' && typeof payload === 'object' && payload !== null) {
      delete (payload as Record<string, unknown>).developmentCode;
    }
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      { message: 'Não foi possível contactar o serviço de autenticação.' },
      { status: 503 },
    );
  }
}
