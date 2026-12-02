import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import {
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  createAdminToken,
  validateAdminPasscodeToken,
  getClientIp,
  checkIpRateLimit,
  recordFailedAttempt,
  resetIpRateLimit,
  logSecurityEvent,
} from '@/lib/auth';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    // 1. Check IP rate limit
    const ipCheck = await checkIpRateLimit(ip);
    if (ipCheck.isBlocked) {
      return NextResponse.json(
        { success: false, error: ipCheck.message, blocked: true },
        { status: 429 }
      );
    }

    // 2. Enforce admin security passcode verification before login
    const cookieStore = await cookies();
    const passcodeCookie = cookieStore.get(ADMIN_PASSCODE_COOKIE_NAME)?.value;
    const passcodeValid = await validateAdminPasscodeToken(passcodeCookie);
    if (!passcodeValid) {
      return NextResponse.json(
        {
          success: false,
          passcodeRequired: true,
          error: 'Security passcode verification is required before administrator login.',
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      await recordFailedAttempt(ip, 'Missing email or password on admin login');
      return NextResponse.json(
        { success: false, error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 3. Authenticate strictly against dedicated `admins` table
    const admin = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (!admin) {
      const failStatus = await recordFailedAttempt(ip, `Failed admin login for non-existent admin ${normalizedEmail}`);
      await logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress: ip,
        details: 'Admin account does not exist in admins table',
      });

      if (failStatus.isBlocked) {
        return NextResponse.json(
          { success: false, error: failStatus.message, blocked: true },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { success: false, error: 'Invalid administrator credentials.' },
        { status: 401 }
      );
    }

    if (admin.status === 'Blocked') {
      return NextResponse.json(
        { success: false, error: 'This administrator account has been suspended.' },
        { status: 403 }
      );
    }

    const isPasswordValid = await bcrypt.compare(password, admin.password);
    if (!isPasswordValid) {
      const failStatus = await recordFailedAttempt(ip, `Incorrect password for admin ${normalizedEmail}`);
      await logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        email: normalizedEmail,
        userId: admin.id,
        ipAddress: ip,
        details: 'Invalid admin password provided',
      });

      if (failStatus.isBlocked) {
        return NextResponse.json(
          { success: false, error: failStatus.message, blocked: true },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { success: false, error: 'Invalid administrator credentials.' },
        { status: 401 }
      );
    }

    // 4. Issue stateless signed admin token (zero DB session storage)
    await resetIpRateLimit(ip);
    const adminToken = await createAdminToken(admin);

    await logSecurityEvent({
      eventType: 'LOGIN_SUCCESS',
      email: admin.email,
      userId: admin.id,
      ipAddress: ip,
      details: `Successful admin login (${admin.role})`,
    });

    const response = NextResponse.json({
      success: true,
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
      token: adminToken,
      message: 'Welcome back, Administrator!',
    });

    // Set dedicated admin HttpOnly cookie
    response.cookies.set({
      name: ADMIN_SESSION_COOKIE_NAME,
      value: adminToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    });

    // Clear one-time passcode gate cookie after successful login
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
    console.error('Admin login error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Administrator authentication failed' },
      { status: 500 }
    );
  }
}
