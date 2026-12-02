import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import {
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
  validateAdminToken,
  validateAdminPasscodeToken,
  ensureDeviceCookie,
} from '@/lib/auth';

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    const passcodeCookie = cookieStore.get(ADMIN_PASSCODE_COOKIE_NAME)?.value;

    const authHeader = request.headers.get('authorization');
    const headerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader;

    const token = headerToken || cookieToken;

    const [admin, passcodeVerified, passcodeRecord] = await Promise.all([
      token ? validateAdminToken(token) : Promise.resolve(null),
      validateAdminPasscodeToken(passcodeCookie),
      prisma.adminPasscode
        .findFirst({ orderBy: { createdAt: 'desc' } })
        .catch(() => null),
    ]);

    const passcodeConfigured = Boolean(passcodeRecord?.passcodeHash);

    if (!admin) {
      return ensureDeviceCookie(
        request,
        NextResponse.json({
          success: true,
          authenticated: false,
          passcodeConfigured,
          passcodeVerified: passcodeConfigured ? passcodeVerified : false,
          admin: null,
        })
      );
    }

    return ensureDeviceCookie(
      request,
      NextResponse.json({
        success: true,
        authenticated: true,
        passcodeConfigured,
        passcodeVerified: true,
        admin: {
          id: admin.id,
          name: admin.name,
          email: admin.email,
          role: admin.role,
          avatar: admin.avatar,
          phone: admin.phone,
          city: admin.city,
          status: admin.status,
        },
      })
    );
  } catch (error: any) {
    console.error('Admin session verification error:', error);
    return NextResponse.json(
      {
        success: false,
        authenticated: false,
        passcodeConfigured: false,
        passcodeVerified: false,
        error: 'Verification failed',
      },
      { status: 500 }
    );
  }
}
