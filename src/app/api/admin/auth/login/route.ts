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
  checkDeviceRateLimit,
  resetDeviceRateLimit,
  attachDeviceCookie,
  rateLimitBlockedResponse,
  respondWithFailedAttempt,
  logSecurityEvent,
  clearCustomerCookieOnResponse,
} from '@/lib/auth';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    // 1. Per-device rate limit check (10 consecutive failures -> 20 min block for this device only)
    const rateCheck = await checkDeviceRateLimit(request, 'admin_login');
    if (rateCheck.isBlocked) {
      return rateLimitBlockedResponse(rateCheck);
    }

    // 2. Enforce admin security passcode verification before login
    const cookieStore = await cookies();
    const passcodeCookie = cookieStore.get(ADMIN_PASSCODE_COOKIE_NAME)?.value;
    const passcodeValid = await validateAdminPasscodeToken(passcodeCookie);
    if (!passcodeValid) {
      return respondWithFailedAttempt(
        request,
        'admin_login',
        'Admin login attempted without passcode verification',
        'Security passcode verification is required before administrator login.',
        403,
        { passcodeRequired: true }
      );
    }

    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return respondWithFailedAttempt(
        request,
        'admin_login',
        'Missing email or password on admin login',
        'Email and password are required.',
        400
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 3. Authenticate strictly against dedicated `admins` table
    const admin = await prisma.admin.findUnique({
      where: { email: normalizedEmail },
    });

    if (!admin) {
      await logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress: ip,
        details: 'Admin account does not exist in admins table',
      });

      return respondWithFailedAttempt(
        request,
        'admin_login',
        `Failed admin login for non-existent email ${normalizedEmail}`,
        'Invalid administrator credentials.',
        401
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
      await logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        email: normalizedEmail,
        userId: admin.id,
        ipAddress: ip,
        details: 'Invalid admin password provided',
      });

      return respondWithFailedAttempt(
        request,
        'admin_login',
        `Incorrect password for admin ${normalizedEmail}`,
        'Invalid administrator credentials.',
        401
      );
    }

    // 4. Issue stateless signed admin token and reset consecutive failure counter
    await resetDeviceRateLimit(request, 'admin_login');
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

    response.cookies.set({
      name: ADMIN_SESSION_COOKIE_NAME,
      value: adminToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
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

    clearCustomerCookieOnResponse(response);
    return attachDeviceCookie(response, rateCheck.newDeviceCookieValue);
  } catch (error: any) {
    console.error('Admin login error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Administrator authentication failed' },
      { status: 500 }
    );
  }
}
