import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  verifyStatelessToken,
} from '@/lib/token';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Protect Admin API routes (allow /api/admin/auth/* for passcode/login/me/logout)
  if (pathname.startsWith('/api/admin')) {
    if (pathname.startsWith('/api/admin/auth')) {
      return NextResponse.next();
    }

    const cookieToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader;
    const adminToken = headerToken || cookieToken;

    const validAdmin = await verifyStatelessToken(adminToken, 'admin');
    if (!validAdmin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Administrator authentication required.' },
        { status: 401 }
      );
    }
    return NextResponse.next();
  }

  // 2. Instant check on Admin Login URL (/admin/login)
  if (pathname === '/admin/login' || pathname.startsWith('/admin/login/')) {
    const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    const validAdmin = await verifyStatelessToken(adminToken, 'admin');
    if (validAdmin) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }
    return NextResponse.next();
  }

  // 3. Instant check on any /admin or /admin/* URL
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const adminToken = request.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    const validAdmin = await verifyStatelessToken(adminToken, 'admin');
    if (!validAdmin) {
      // Redirect to /admin/login where the Passcode Gate will be required first
      return NextResponse.redirect(new URL('/admin/login', request.url));
    }
    return NextResponse.next();
  }

  // 4. Protect Customer Dashboard routes strictly with customer token
  if (pathname === '/dashboard' || pathname.startsWith('/dashboard/') || pathname.startsWith('/dashboard-')) {
    const customerToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    const validCustomer = await verifyStatelessToken(customerToken, 'customer');
    if (!validCustomer) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/api/admin/:path*',
    '/admin/:path*',
    '/admin',
    '/dashboard/:path*',
    '/dashboard',
    '/dashboard-:path*',
  ],
};
