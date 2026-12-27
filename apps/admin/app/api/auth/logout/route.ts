import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  getAdminSessionToken,
  getApiBaseUrl,
} from '../../../../../lib/server-api';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ message: 'Origem não permitida.' }, { status: 403 });
  }

  const token = await getAdminSessionToken();
  if (token) {
    await fetch(getApiBaseUrl() + '/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token },
      cache: 'no-store',
    }).catch(() => undefined);
  }

  const response = NextResponse.json({ revoked: true });
  response.cookies.set({
    name: ADMIN_SESSION_COOKIE,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0,
  });
  return response;
}
