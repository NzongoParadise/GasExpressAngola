import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSessionToken,
  getApiBaseUrl,
} from '../../../../../../lib/server-api';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ sellerId: string }> },
) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem não permitida.' }, { status: 403 });
  }

  const token = await getAdminSessionToken();
  if (!token) {
    return NextResponse.json({ message: 'Sessão administrativa necessária.' }, { status: 401 });
  }

  const { sellerId } = await context.params;
  if (!sellerId || sellerId.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(sellerId)) {
    return NextResponse.json({ message: 'Identificador de vendedor inválido.' }, { status: 400 });
  }

  try {
    const response = await fetch(
      getApiBaseUrl() + '/admin/sellers/' + encodeURIComponent(sellerId) + '/approve',
      {
        method: 'POST',
        headers: { Accept: 'application/json', Authorization: 'Bearer ' + token },
        cache: 'no-store',
      },
    );
    const payload = await response.json().catch(() => ({}));
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json(
      { message: 'Não foi possível aprovar a candidatura.' },
      { status: 503 },
    );
  }
}
