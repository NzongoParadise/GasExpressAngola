import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSessionToken,
  getApiBaseUrl,
} from '../../../../../lib/server-api';

export const dynamic = 'force-dynamic';

export async function GET() {
  const token = await getAdminSessionToken();
  if (!token) {
    return NextResponse.json({ message: 'Sessão administrativa necessária.' }, { status: 401 });
  }

  try {
    const response = await fetch(getApiBaseUrl() + '/admin/catalog/products', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json({ message: 'Não foi possível carregar o catálogo.' }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem não permitida.' }, { status: 403 });
  }

  const token = await getAdminSessionToken();
  if (!token) {
    return NextResponse.json({ message: 'Sessão administrativa necessária.' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { name?: unknown; capacityKg?: unknown };
    if (
      typeof body.name !== 'string' ||
      typeof body.capacityKg !== 'string'
    ) {
      return NextResponse.json({ message: 'Nome e capacidade são obrigatórios.' }, { status: 400 });
    }

    const response = await fetch(getApiBaseUrl() + '/admin/catalog/products', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({ name: body.name, capacityKg: body.capacityKg }),
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json({ message: 'Não foi possível criar o produto.' }, { status: 503 });
  }
}
