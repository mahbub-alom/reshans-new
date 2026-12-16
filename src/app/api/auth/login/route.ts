import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  createCustomerToken,
  getClientIp,
  checkDeviceRateLimit,
  resetDeviceRateLimit,
  attachDeviceCookie,
  rateLimitBlockedResponse,
  respondWithFailedAttempt,
  logSecurityEvent,
  clearAdminCookiesOnResponse,
} from '@/lib/auth';

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    // 1. Per-device rate limit check (10 consecutive failures -> 20 min block for this device only)
    const rateCheck = await checkDeviceRateLimit(request, 'customer_login');
    if (rateCheck.isBlocked) {
      return rateLimitBlockedResponse(rateCheck);
    }

    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return respondWithFailedAttempt(
        request,
        'customer_login',
        'Missing email or password on customer login',
        'Email and password are required',
        400
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Fetch User dynamically from database
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      await logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        email: normalizedEmail,
        ipAddress: ip,
        details: 'User does not exist',
      });

      return respondWithFailedAttempt(
        request,
        'customer_login',
        `Failed login attempt for non-existing email ${normalizedEmail}`,
        'Invalid credentials. Please verify your email and password.',
        401
      );
    }

    // 2b. Strictly separate Customer login from Admin portal
    if (user.role !== 'CUSTOMER') {
      return respondWithFailedAttempt(
        request,
        'customer_login',
        `Non-customer login attempted on customer endpoint (${normalizedEmail})`,
        'Please use the dedicated Admin Portal to sign in.',
        403
      );
    }

    // 3. Social account enforcement
    if (user.authProvider !== 'LOCAL' && !user.password) {
      return respondWithFailedAttempt(
        request,
        'customer_login',
        `Password login attempted on ${user.authProvider} social account`,
        `This account was registered using ${user.authProvider}. Please sign in using your social account.`,
        400
      );
    }

    // 4. Verify account active status
    if (user.status === 'Blocked') {
      return NextResponse.json(
        { success: false, error: 'This account has been suspended. Please contact customer support.' },
        { status: 403 }
      );
    }

    // 5. Compare secure password hash
    const isPasswordValid = await bcrypt.compare(password, user.password || '');
    if (!isPasswordValid) {
      await logSecurityEvent({
        eventType: 'LOGIN_FAILED',
        email: normalizedEmail,
        userId: user.id,
        ipAddress: ip,
        details: 'Invalid password provided',
      });

      return respondWithFailedAttempt(
        request,
        'customer_login',
        `Incorrect password for ${normalizedEmail}`,
        'Invalid credentials. Please verify your email and password.',
        401
      );
    }

    // 6. Successful Authentication: Reset consecutive failure counter & Create stateless customer token
    await resetDeviceRateLimit(request, 'customer_login');
    const sessionToken = await createCustomerToken(user);

    await logSecurityEvent({
      eventType: 'LOGIN_SUCCESS',
      email: user.email,
      userId: user.id,
      ipAddress: ip,
      details: `Successful login as ${user.role}`,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        phone: user.phone,
        gender: (user as any).gender || 'Male',
        dob: (user as any).dob || '',
        city: user.city,
        authProvider: user.authProvider,
      },
      token: sessionToken,
      message: 'Welcome back!',
    });

    response.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: sessionToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_TTL_SECONDS,
    });

    clearAdminCookiesOnResponse(response);
    return attachDeviceCookie(response, rateCheck.newDeviceCookieValue);
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Authentication failed' },
      { status: 500 }
    );
  }
}
