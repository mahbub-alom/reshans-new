import { cookies } from 'next/headers';
import crypto from 'crypto';
import prisma from './prisma';
import {
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
  signStatelessToken,
  verifyStatelessToken,
} from './token';

export {
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
};

// 1 Hour temporary IP block duration
const BLOCK_DURATION_MS = 60 * 60 * 1000;
// Maximum failed attempts / requests before 1 hour temporary block
const MAX_ATTEMPTS_BEFORE_BLOCK = 10;
// Rolling evaluation window (10 minutes)
const WINDOW_DURATION_MS = 10 * 60 * 1000;

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const ADMIN_PASSCODE_TTL_SECONDS = 30 * 60; // 30 minutes

export function getClientIp(req?: Request): string {
  if (req) {
    const xForwardedFor = req.headers.get('x-forwarded-for');
    if (xForwardedFor) {
      const first = xForwardedFor.split(',')[0].trim();
      if (first) return first;
    }
    const realIp = req.headers.get('x-real-ip');
    if (realIp) return realIp.trim();
    const cfConnectingIp = req.headers.get('cf-connecting-ip');
    if (cfConnectingIp) return cfConnectingIp.trim();
  }
  return '127.0.0.1';
}

/**
 * Check if the given IP address is currently blocked
 */
export async function checkIpRateLimit(
  ip: string
): Promise<{ isBlocked: boolean; message?: string; remainingMs?: number }> {
  try {
    const record = await prisma.ipRateLimit.findUnique({
      where: { ipAddress: ip },
    });

    if (!record) {
      return { isBlocked: false };
    }

    const now = new Date();
    if (record.blockedUntil && record.blockedUntil > now) {
      const remainingMs = record.blockedUntil.getTime() - now.getTime();
      return {
        isBlocked: true,
        remainingMs,
        message: 'Your access has been temporarily blocked due to suspicious activity. Please try again after 1 hour.',
      };
    }

    return { isBlocked: false };
  } catch (err) {
    console.error('Error checking IP rate limit:', err);
    return { isBlocked: false };
  }
}

/**
 * Record a suspicious or failed attempt against an IP address
 */
export async function recordFailedAttempt(
  ip: string,
  reason = 'Repeated failed authentication'
): Promise<{ isBlocked: boolean; message?: string }> {
  try {
    const now = new Date();
    const record = await prisma.ipRateLimit.findUnique({
      where: { ipAddress: ip },
    });

    if (!record) {
      await prisma.ipRateLimit.create({
        data: {
          ipAddress: ip,
          attempts: 1,
          windowStart: now,
        },
      });
      return { isBlocked: false };
    }

    const windowElapsed = now.getTime() - record.windowStart.getTime();
    let newAttempts = record.attempts + 1;
    let windowStart = record.windowStart;

    if (windowElapsed > WINDOW_DURATION_MS) {
      newAttempts = 1;
      windowStart = now;
    }

    if (newAttempts >= MAX_ATTEMPTS_BEFORE_BLOCK) {
      const blockedUntil = new Date(now.getTime() + BLOCK_DURATION_MS);
      await prisma.ipRateLimit.update({
        where: { ipAddress: ip },
        data: {
          attempts: newAttempts,
          blockedUntil,
          blockedReason: reason,
        },
      });

      await logSecurityEvent({
        eventType: 'IP_BLOCKED',
        ipAddress: ip,
        details: `IP ${ip} blocked for 1 hour. Reason: ${reason}. Attempts: ${newAttempts}`,
      });

      return {
        isBlocked: true,
        message: 'Your access has been temporarily blocked due to suspicious activity. Please try again after 1 hour.',
      };
    }

    await prisma.ipRateLimit.update({
      where: { ipAddress: ip },
      data: {
        attempts: newAttempts,
        windowStart,
      },
    });

    return { isBlocked: false };
  } catch (err) {
    console.error('Error recording failed attempt:', err);
    return { isBlocked: false };
  }
}

/**
 * Reset rate limit counter on successful authenticated action
 */
export async function resetIpRateLimit(ip: string) {
  try {
    await prisma.ipRateLimit.deleteMany({
      where: { ipAddress: ip },
    });
  } catch {
    // Ignore error
  }
}

/**
 * Record important security audits
 */
export async function logSecurityEvent(params: {
  eventType:
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOGOUT'
    | 'REGISTER'
    | 'ROLE_CHANGE'
    | 'PASSWORD_RESET'
    | 'IP_BLOCKED'
    | 'ADMIN_PASSCODE_SUCCESS'
    | 'ADMIN_PASSCODE_FAILED';
  email?: string;
  userId?: string;
  ipAddress?: string;
  details?: string;
}) {
  try {
    await prisma.securityLog.create({
      data: {
        eventType: params.eventType,
        email: params.email || null,
        userId: params.userId || null,
        ipAddress: params.ipAddress || null,
        details: params.details || null,
      },
    });
  } catch (err) {
    console.error('Failed to write security log:', err);
  }
}

/**
 * Verify admin security passcode using constant-time SHA-256 comparison
 */
export function verifyAdminPasscodeInput(inputPasscode: string): boolean {
  const expected = process.env.ADMIN_PASSCODE || 'RESHANS2026';
  const inputHash = crypto.createHash('sha256').update(inputPasscode.trim()).digest();
  const expectedHash = crypto.createHash('sha256').update(expected.trim()).digest();
  return crypto.timingSafeEqual(inputHash, expectedHash);
}

/**
 * Create stateless signed token for a Customer (no DB session row stored)
 */
export async function createCustomerToken(user: { id: string; tokenVersion?: number }): Promise<string> {
  return signStatelessToken(
    {
      sub: user.id,
      tv: user.tokenVersion ?? 0,
      type: 'customer',
    },
    SESSION_TTL_SECONDS
  );
}

/**
 * Create stateless signed token for an Admin (no DB session row stored)
 */
export async function createAdminToken(admin: { id: string; tokenVersion?: number }): Promise<string> {
  return signStatelessToken(
    {
      sub: admin.id,
      tv: admin.tokenVersion ?? 0,
      type: 'admin',
    },
    SESSION_TTL_SECONDS
  );
}

/**
 * Create stateless signed passcode-verified token for Admin Login Gate
 */
export async function createAdminPasscodeToken(): Promise<string> {
  return signStatelessToken(
    {
      type: 'admin_passcode',
    },
    ADMIN_PASSCODE_TTL_SECONDS
  );
}

/**
 * Validate stateless Customer token and ensure user is active Customer with matching tokenVersion
 */
export async function validateCustomerToken(token: string | undefined | null) {
  const payload = await verifyStatelessToken(token, 'customer');
  if (!payload || !payload.sub) return null;

  try {
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
    });

    if (!user) return null;
    if (user.status === 'Blocked') return null;
    if (user.role !== 'CUSTOMER') return null;
    if ((user.tokenVersion ?? 0) !== (payload.tv ?? 0)) return null;

    return user;
  } catch (err) {
    console.error('Customer token validation error:', err);
    return null;
  }
}

/**
 * Validate stateless Admin token against separate `admins` table
 */
export async function validateAdminToken(token: string | undefined | null) {
  const payload = await verifyStatelessToken(token, 'admin');
  if (!payload || !payload.sub) return null;

  try {
    const admin = await prisma.admin.findUnique({
      where: { id: payload.sub },
    });

    if (!admin) return null;
    if (admin.status === 'Blocked') return null;
    if ((admin.tokenVersion ?? 0) !== (payload.tv ?? 0)) return null;

    return admin;
  } catch (err) {
    console.error('Admin token validation error:', err);
    return null;
  }
}

/**
 * Validate stateless Admin passcode-verified cookie
 */
export async function validateAdminPasscodeToken(token: string | undefined | null): Promise<boolean> {
  const payload = await verifyStatelessToken(token, 'admin_passcode');
  return !!payload;
}

/**
 * Extract Bearer or cookie token from request for Customer routes
 */
export async function extractCustomerFromRequest(request: Request) {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  const authHeader = request.headers.get('authorization');
  const headerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.substring(7)
    : authHeader;

  const token = headerToken || cookieToken;
  if (!token) return null;

  return validateCustomerToken(token);
}

/**
 * Extract Bearer or cookie token from request for Admin routes
 */
export async function extractAdminFromRequest(request: Request) {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(ADMIN_SESSION_COOKIE_NAME)?.value;

  const authHeader = request.headers.get('authorization');
  const headerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.substring(7)
    : authHeader;

  const token = headerToken || cookieToken;
  if (!token) return null;

  return validateAdminToken(token);
}

/**
 * Invalidate all stateless tokens for a customer by bumping tokenVersion
 */
export async function invalidateAllUserSessions(userId: string) {
  try {
    await prisma.user.update({
      where: { id: userId },
      data: { tokenVersion: { increment: 1 } },
    });
  } catch {
    // Ignore error
  }
}

/**
 * Invalidate all stateless tokens for an admin by bumping tokenVersion
 */
export async function invalidateAllAdminSessions(adminId: string) {
  try {
    await prisma.admin.update({
      where: { id: adminId },
      data: { tokenVersion: { increment: 1 } },
    });
  } catch {
    // Ignore error
  }
}
