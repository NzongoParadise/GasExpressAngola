import { NextRequest, NextResponse } from 'next/server';
import {
  getAdminSessionToken,
  getApiBaseUrl,
} from '../../../../../../lib/server-api';

export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ productId: string }> },
) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem não permitida.' }, { status: 403 });
  }

  const token = await getAdminSessionToken();
  if (!token) {
    return NextResponse.json({ message: 'Sessão administrativa necessária.' }, { status: 401 });
  }

  const { productId } = await context.params;
  if (!productId || productId.length > 100 || !/^[a-zA-Z0-9_-]+$/.test(productId)) {
    return NextResponse.json({ message: 'Identificador de produto inválido.' }, { status: 400 });
  }

  try {
    const body = (await request.json()) as {
      name?: unknown;
      capacityKg?: unknown;
      active?: unknown;
    };

    const response = await fetch(
      getApiBaseUrl() + '/admin/catalog/products/' + encodeURIComponent(productId),
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: 'Bearer ' + token,
        },
        body: JSON.stringify(body),
        cache: 'no-store',
      },
    );
    const payload = await response.json().catch(() => ({}));
    return NextResponse.json(payload, { status: response.status });
  } catch {
    return NextResponse.json({ message: 'Não foi possível actualizar o produto.' }, { status: 503 });
  }
}
