import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import prisma from '@/lib/prisma';
import {
  ADMIN_PASSCODE_COOKIE_NAME,
  ADMIN_PASSCODE_TTL_SECONDS,
  createAdminPasscodeToken,
  getClientIp,
  checkIpRateLimit,
  recordFailedAttempt,
  resetIpRateLimit,
  logSecurityEvent,
} from '@/lib/auth';

const SIX_DIGIT_REGEX = /^\d{6}$/;

export async function POST(request: Request) {
  const ip = getClientIp(request);

  try {
    const ipCheck = await checkIpRateLimit(ip);
    if (ipCheck.isBlocked) {
      return NextResponse.json(
        { success: false, error: ipCheck.message, blocked: true },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { passcode, confirmPasscode, mode } = body;

    const cleanPasscode = typeof passcode === 'string' ? passcode.trim() : '';
    if (!SIX_DIGIT_REGEX.test(cleanPasscode)) {
      return NextResponse.json(
        { success: false, error: 'Passcode must be exactly 6 numeric digits.' },
        { status: 400 }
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
          return NextResponse.json(
            { success: false, error: 'Passcode and confirm passcode do not match.' },
            { status: 400 }
          );
        }
      }

      const hashedPasscode = await bcrypt.hash(cleanPasscode, 10);
      await prisma.adminPasscode.create({
        data: { passcodeHash: hashedPasscode },
      });

      await resetIpRateLimit(ip);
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

      return response;
    }

    // Prevent overwriting an already-configured passcode via setup mode
    if (mode === 'setup') {
      return NextResponse.json(
        {
          success: false,
          passcodeConfigured: true,
          error: 'An admin passcode is already configured. Please enter it to verify.',
        },
        { status: 409 }
      );
    }

    // CASE 2: Already configured in `admin_passcodes` table -> Verify against stored bcrypt hash
    const isMatch = await bcrypt.compare(cleanPasscode, existingPasscode!.passcodeHash);
    if (!isMatch) {
      const failStatus = await recordFailedAttempt(ip, 'Invalid 6-digit admin passcode attempt');
      await logSecurityEvent({
        eventType: 'ADMIN_PASSCODE_FAILED',
        ipAddress: ip,
        details: 'Incorrect 6-digit admin passcode submitted',
      });

      if (failStatus.isBlocked) {
        return NextResponse.json(
          { success: false, error: failStatus.message, blocked: true },
          { status: 429 }
        );
      }

      return NextResponse.json(
        { success: false, error: 'Incorrect 6-digit passcode. Please try again.' },
        { status: 401 }
      );
    }

    await resetIpRateLimit(ip);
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

    return response;
  } catch (error: any) {
    console.error('Admin passcode verification error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Passcode verification failed' },
      { status: 500 }
    );
  }
}
