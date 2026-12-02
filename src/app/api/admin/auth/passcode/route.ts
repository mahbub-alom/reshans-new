import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import {
  ADMIN_PASSCODE_COOKIE_NAME,
  ADMIN_PASSCODE_TTL_SECONDS,
  createAdminPasscodeToken,
  getClientIp,
  checkDeviceRateLimit,
  resetDeviceRateLimit,
  attachDeviceCookie,
  rateLimitBlockedResponse,
  respondWithFailedAttempt,
  logSecurityEvent,
} from '@/lib/auth';

const SIX_DIGIT_REGEX = /^\d{6}$/;

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    // 1. Per-device rate limit check (10 consecutive failures -> 20 min block for this device only)
    const rateCheck = await checkDeviceRateLimit(request, 'admin_passcode');
    if (rateCheck.isBlocked) {
      return rateLimitBlockedResponse(rateCheck);
    }

    const body = await request.json();
    const { passcode, confirmPasscode, mode } = body;

    const cleanPasscode = typeof passcode === 'string' ? passcode.trim() : '';
    if (!SIX_DIGIT_REGEX.test(cleanPasscode)) {
      return respondWithFailedAttempt(
        request,
        'admin_passcode',
        'Invalid 6-digit passcode format',
        'Passcode must be exactly 6 numeric digits.',
        400
      );
    }

    // Check dedicated `admin_passcodes` table
    const existingPasscode = await prisma.adminPasscode.findFirst({
      orderBy: { createdAt: 'desc' },
    });
    const isAlreadyConfigured = Boolean(existingPasscode?.passcodeHash);

    // CASE 1: Not yet configured in DB -> Set new 6-digit passcode
    if (!isAlreadyConfigured) {
      if (confirmPasscode !== undefined) {
        const cleanConfirm = typeof confirmPasscode === 'string' ? confirmPasscode.trim() : '';
        if (cleanConfirm !== cleanPasscode) {
          return respondWithFailedAttempt(
            request,
            'admin_passcode',
            'Passcode confirmation mismatch during setup',
            'Passcode and confirm passcode do not match.',
            400
          );
        }
      }

      const hashedPasscode = await bcrypt.hash(cleanPasscode, 10);
      await prisma.adminPasscode.create({
        data: { passcodeHash: hashedPasscode },
      });

      await resetDeviceRateLimit(request, 'admin_passcode');
      const passcodeToken = await createAdminPasscodeToken();

      await logSecurityEvent({
        eventType: 'ADMIN_PASSCODE_SUCCESS',
        ipAddress: ip,
        details: 'Initial 6-digit admin passcode created in admin_passcodes table',
      });

      const response = NextResponse.json({
        success: true,
        passcodeConfigured: true,
        passcodeVerified: true,
        message: '6-digit admin passcode set successfully. Proceed to administrator login.',
      });

      response.cookies.set({
        name: ADMIN_PASSCODE_COOKIE_NAME,
        value: passcodeToken,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: ADMIN_PASSCODE_TTL_SECONDS,
      });

      return attachDeviceCookie(response, rateCheck.newDeviceCookieValue);
    }

    // Prevent overwriting an already-configured passcode via setup mode
    if (mode === 'setup') {
      return respondWithFailedAttempt(
        request,
        'admin_passcode',
        'Attempted setup overwrite on already configured passcode',
        'An admin passcode is already configured. Please enter it to verify.',
        409,
        { passcodeConfigured: true }
      );
    }

    // CASE 2: Already configured in `admin_passcodes` table -> Verify against stored bcrypt hash
    const isMatch = await bcrypt.compare(cleanPasscode, existingPasscode!.passcodeHash);
    if (!isMatch) {
      await logSecurityEvent({
        eventType: 'ADMIN_PASSCODE_FAILED',
        ipAddress: ip,
        details: 'Incorrect 6-digit admin passcode submitted',
      });

      return respondWithFailedAttempt(
        request,
        'admin_passcode',
        'Incorrect 6-digit admin passcode',
        'Incorrect 6-digit passcode. Please try again.',
        401
      );
    }

    await resetDeviceRateLimit(request, 'admin_passcode');
    const passcodeToken = await createAdminPasscodeToken();

    await logSecurityEvent({
      eventType: 'ADMIN_PASSCODE_SUCCESS',
      ipAddress: ip,
      details: '6-digit admin passcode verified',
    });

    const response = NextResponse.json({
      success: true,
      passcodeConfigured: true,
      passcodeVerified: true,
      message: 'Passcode verified. Proceed to administrator login.',
    });

    response.cookies.set({
      name: ADMIN_PASSCODE_COOKIE_NAME,
      value: passcodeToken,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: ADMIN_PASSCODE_TTL_SECONDS,
    });

    return attachDeviceCookie(response, rateCheck.newDeviceCookieValue);
  } catch (error: any) {
    console.error('Admin passcode verification error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Passcode verification failed' },
      { status: 500 }
    );
  }
}
