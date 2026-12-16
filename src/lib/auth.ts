import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from './prisma';
import {
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
  DEVICE_COOKIE_NAME,
  signStatelessToken,
  verifyStatelessToken,
} from './token';

export {
  SESSION_COOKIE_NAME,
  ADMIN_SESSION_COOKIE_NAME,
  ADMIN_PASSCODE_COOKIE_NAME,
  DEVICE_COOKIE_NAME,
};

// 20 minutes temporary block duration per device after 10 consecutive failures
export const BLOCK_DURATION_MS = 20 * 60 * 1000;
export const MAX_ATTEMPTS_BEFORE_BLOCK = 10;
const DEVICE_COOKIE_TTL_SECONDS = 365 * 24 * 60 * 60; // 1 year

export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
export const ADMIN_PASSCODE_TTL_SECONDS = 30 * 60; // 30 minutes

export type RateLimitScope =
  | 'admin_passcode'
  | 'admin_login'
  | 'customer_login'
  | 'customer_register'
  | 'social_login';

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

function parseCookieFromHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

function formatBlockMessage(remainingMs: number): string {
  const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
  return `Too many consecutive failed attempts. This device is temporarily blocked for ${remainingMinutes} minute(s). Please try again later.`;
}

/**
 * Resolve per-device rate limit identifiers so blocking one device never locks out other devices/users.
 */
async function resolveDeviceKeys(
  req: Request,
  scope: RateLimitScope
): Promise<{
  hasExistingCookie: boolean;
  keys: string[];
  deviceKey: string;
  ipUaKey: string;
  newDeviceCookieValue?: string;
}> {
  const ip = getClientIp(req);
  const ua = req.headers.get('user-agent') || 'unknown-ua';
  const ipUaHash = crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 20);
  const ipUaKey = `${scope}:ipua:${ipUaHash}`;

  const rawDeviceCookie = parseCookieFromHeader(req.headers.get('cookie'), DEVICE_COOKIE_NAME);
  let deviceId: string | undefined;
  let newDeviceCookieValue: string | undefined;
  let hasExistingCookie = false;

  if (rawDeviceCookie) {
    const verified = await verifyStatelessToken(rawDeviceCookie, 'device');
    if (verified?.sub) {
      deviceId = verified.sub;
      hasExistingCookie = true;
    }
  }

  if (!deviceId) {
    deviceId = crypto.randomUUID();
    newDeviceCookieValue = await signStatelessToken(
      { sub: deviceId, type: 'device' },
      DEVICE_COOKIE_TTL_SECONDS
    );
  }

  const deviceKey = `${scope}:dev:${deviceId}`;
  return {
    hasExistingCookie,
    keys: [deviceKey, ipUaKey],
    deviceKey,
    ipUaKey,
    newDeviceCookieValue,
  };
}

/**
 * Issue signed device cookie on initial read endpoints if missing
 */
export async function ensureDeviceCookie(req: Request, response: NextResponse): Promise<NextResponse> {
  const rawDeviceCookie = parseCookieFromHeader(req.headers.get('cookie'), DEVICE_COOKIE_NAME);
  if (rawDeviceCookie) {
    const verified = await verifyStatelessToken(rawDeviceCookie, 'device');
    if (verified?.sub) return response;
  }
  const newCookie = await signStatelessToken(
    { sub: crypto.randomUUID(), type: 'device' },
    DEVICE_COOKIE_TTL_SECONDS
  );
  return attachDeviceCookie(response, newCookie);
}

/**
 * Attach persistent signed device identifier cookie if newly generated
 */
export function attachDeviceCookie(
  response: NextResponse,
  newDeviceCookieValue?: string
): NextResponse {
  if (newDeviceCookieValue) {
    response.cookies.set({
      name: DEVICE_COOKIE_NAME,
      value: newDeviceCookieValue,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: DEVICE_COOKIE_TTL_SECONDS,
    });
  }
  return response;
}

/**
 * Check if the current device is blocked on the given endpoint scope
 */
export async function checkDeviceRateLimit(
  req: Request,
  scope: RateLimitScope
): Promise<{
  isBlocked: boolean;
  message?: string;
  remainingMs?: number;
  retryAfterSeconds?: number;
  newDeviceCookieValue?: string;
}> {
  const { hasExistingCookie, deviceKey, ipUaKey, newDeviceCookieValue } = await resolveDeviceKeys(
    req,
    scope
  );
  // Check deviceKey when browser already has its unique device cookie so other devices on same IP/UA aren't blocked;
  // fall back to ipUaKey when no device cookie is present (e.g. cleared cookies or cookie-less script).
  const keysToCheck = hasExistingCookie ? [deviceKey] : [ipUaKey];

  try {
    const records = await prisma.ipRateLimit.findMany({
      where: { ipAddress: { in: keysToCheck } },
    });

    const now = new Date();
    const expiredIds: string[] = [];

    for (const record of records) {
      if (record.blockedUntil) {
        if (record.blockedUntil > now) {
          const remainingMs = record.blockedUntil.getTime() - now.getTime();
          return {
            isBlocked: true,
            remainingMs,
            retryAfterSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
            message: formatBlockMessage(remainingMs),
            newDeviceCookieValue,
          };
        }
        // Expired 20-min block -> queue cleanup so device gets a fresh start
        expiredIds.push(record.id);
      }
    }

    if (expiredIds.length > 0) {
      await prisma.ipRateLimit.deleteMany({
        where: { id: { in: expiredIds } },
      });
    }

    return { isBlocked: false, newDeviceCookieValue };
  } catch (err) {
    console.error('Error checking device rate limit:', err);
    return { isBlocked: false, newDeviceCookieValue };
  }
}

/**
 * Record a consecutive failed attempt for this device + scope; blocks for 20 minutes at 10 failures
 */
export async function recordDeviceFailedAttempt(
  req: Request,
  scope: RateLimitScope,
  reason = 'Repeated failed authentication'
): Promise<{
  isBlocked: boolean;
  message?: string;
  attemptsRemaining?: number;
  retryAfterSeconds?: number;
  newDeviceCookieValue?: string;
}> {
  const { keys, newDeviceCookieValue } = await resolveDeviceKeys(req, scope);
  const ip = getClientIp(req);

  try {
    const now = new Date();
    let maxAttempts = 0;

    for (const key of keys) {
      const existing = await prisma.ipRateLimit.findUnique({
        where: { ipAddress: key },
      });

      if (!existing) {
        await prisma.ipRateLimit.create({
          data: {
            ipAddress: key,
            attempts: 1,
            windowStart: now,
          },
        });
        maxAttempts = Math.max(maxAttempts, 1);
        continue;
      }

      // If a previous block has already expired, start counting fresh from 1
      const hadExpiredBlock = existing.blockedUntil && existing.blockedUntil <= now;
      const nextAttempts = hadExpiredBlock ? 1 : existing.attempts + 1;

      if (nextAttempts >= MAX_ATTEMPTS_BEFORE_BLOCK) {
        const blockedUntil = new Date(now.getTime() + BLOCK_DURATION_MS);
        await prisma.ipRateLimit.update({
          where: { ipAddress: key },
          data: {
            attempts: nextAttempts,
            windowStart: hadExpiredBlock ? now : existing.windowStart,
            blockedUntil,
            blockedReason: reason,
          },
        });
        maxAttempts = Math.max(maxAttempts, nextAttempts);
      } else {
        await prisma.ipRateLimit.update({
          where: { ipAddress: key },
          data: {
            attempts: nextAttempts,
            windowStart: hadExpiredBlock ? now : existing.windowStart,
            blockedUntil: null,
            blockedReason: null,
          },
        });
        maxAttempts = Math.max(maxAttempts, nextAttempts);
      }
    }

    if (maxAttempts >= MAX_ATTEMPTS_BEFORE_BLOCK) {
      await logSecurityEvent({
        eventType: 'IP_BLOCKED',
        ipAddress: ip,
        details: `Device blocked on ${scope} for 20 minutes after ${MAX_ATTEMPTS_BEFORE_BLOCK} consecutive failed attempts. Reason: ${reason}`,
      });

      return {
        isBlocked: true,
        attemptsRemaining: 0,
        retryAfterSeconds: Math.ceil(BLOCK_DURATION_MS / 1000),
        message: formatBlockMessage(BLOCK_DURATION_MS),
        newDeviceCookieValue,
      };
    }

    return {
      isBlocked: false,
      attemptsRemaining: Math.max(0, MAX_ATTEMPTS_BEFORE_BLOCK - maxAttempts),
      newDeviceCookieValue,
    };
  } catch (err) {
    console.error('Error recording failed device attempt:', err);
    return { isBlocked: false, newDeviceCookieValue };
  }
}

/**
 * Reset consecutive failure counter for this device + scope on success
 */
export async function resetDeviceRateLimit(req: Request, scope: RateLimitScope) {
  try {
    const { keys } = await resolveDeviceKeys(req, scope);
    await prisma.ipRateLimit.deleteMany({
      where: { ipAddress: { in: keys } },
    });
  } catch {
    // Ignore error
  }
}

export function rateLimitBlockedResponse(check: {
  message?: string;
  retryAfterSeconds?: number;
  newDeviceCookieValue?: string;
}) {
  const res = NextResponse.json(
    {
      success: false,
      blocked: true,
      retryAfterSeconds: check.retryAfterSeconds ?? Math.ceil(BLOCK_DURATION_MS / 1000),
      error: check.message || formatBlockMessage(BLOCK_DURATION_MS),
    },
    {
      status: 429,
      headers: check.retryAfterSeconds
        ? { 'Retry-After': String(check.retryAfterSeconds) }
        : undefined,
    }
  );
  return attachDeviceCookie(res, check.newDeviceCookieValue);
}

export async function respondWithFailedAttempt(
  req: Request,
  scope: RateLimitScope,
  reason: string,
  errorMessage: string,
  status: number,
  extra?: Record<string, unknown>
) {
  const failStatus = await recordDeviceFailedAttempt(req, scope, reason);
  if (failStatus.isBlocked) {
    return rateLimitBlockedResponse(failStatus);
  }
  const res = NextResponse.json(
    {
      success: false,
      error: errorMessage,
      attemptsRemaining: failStatus.attemptsRemaining,
      ...extra,
    },
    { status }
  );
  return attachDeviceCookie(res, failStatus.newDeviceCookieValue);
}

// Legacy compatibility helpers (updated to 20-minute block duration)
export async function checkIpRateLimit(
  ip: string
): Promise<{ isBlocked: boolean; message?: string; remainingMs?: number }> {
  try {
    const record = await prisma.ipRateLimit.findUnique({
      where: { ipAddress: ip },
    });

    if (!record) return { isBlocked: false };

    const now = new Date();
    if (record.blockedUntil && record.blockedUntil > now) {
      const remainingMs = record.blockedUntil.getTime() - now.getTime();
      return {
        isBlocked: true,
        remainingMs,
        message: formatBlockMessage(remainingMs),
      };
    }

    if (record.blockedUntil && record.blockedUntil <= now) {
      await prisma.ipRateLimit.delete({ where: { ipAddress: ip } }).catch(() => {});
    }

    return { isBlocked: false };
  } catch (err) {
    console.error('Error checking IP rate limit:', err);
    return { isBlocked: false };
  }
}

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
        data: { ipAddress: ip, attempts: 1, windowStart: now },
      });
      return { isBlocked: false };
    }

    const hadExpiredBlock = record.blockedUntil && record.blockedUntil <= now;
    const newAttempts = hadExpiredBlock ? 1 : record.attempts + 1;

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
        details: `Client ${ip} blocked for 20 minutes. Reason: ${reason}. Attempts: ${newAttempts}`,
      });

      return {
        isBlocked: true,
        message: formatBlockMessage(BLOCK_DURATION_MS),
      };
    }

    await prisma.ipRateLimit.update({
      where: { ipAddress: ip },
      data: {
        attempts: newAttempts,
        windowStart: hadExpiredBlock ? now : record.windowStart,
        blockedUntil: null,
      },
    });

    return { isBlocked: false };
  } catch (err) {
    console.error('Error recording failed attempt:', err);
    return { isBlocked: false };
  }
}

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

export function clearCustomerCookieOnResponse(response: NextResponse): NextResponse {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: '',
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return response;
}

export function clearAdminCookiesOnResponse(response: NextResponse): NextResponse {
  for (const name of [ADMIN_SESSION_COOKIE_NAME, ADMIN_PASSCODE_COOKIE_NAME]) {
    response.cookies.set({
      name,
      value: '',
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
    });
  }
  return response;
}
