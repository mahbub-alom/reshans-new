import { NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
  extractAdminFromRequest,
  logSecurityEvent,
  getClientIp,
} from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (admin) {
      await logSecurityEvent({
        eventType: 'LOGOUT',
        email: admin.email,
        userId: admin.id,
        ipAddress: getClientIp(request),
        details: 'Admin logged out',
      });
    }

    const response = NextResponse.json({
      success: true,
      message: 'Administrator logged out successfully',
    });

    response.cookies.set({
      name: ADMIN_SESSION_COOKIE_NAME,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    response.cookies.set({
      name: ADMIN_PASSCODE_COOKIE_NAME,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });

    return response;
  } catch (error: any) {
    console.error('Admin logout error:', error);
    return NextResponse.json(
      { success: false, error: 'Logout failed' },
      { status: 500 }
    );
  }
}
