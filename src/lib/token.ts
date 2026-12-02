export const SESSION_COOKIE_NAME = 'reshans_session_token';
export const ADMIN_SESSION_COOKIE_NAME = 'reshans_admin_token';
export const ADMIN_PASSCODE_COOKIE_NAME = 'reshans_admin_passcode';
export const DEVICE_COOKIE_NAME = 'reshans_device_id';

export type StatelessTokenType = 'customer' | 'admin' | 'admin_passcode' | 'device';

export interface StatelessTokenPayload {
  sub?: string;
  tv?: number;
  type: StatelessTokenType;
  exp: number;
}

const getSecret = (): string => {
  return process.env.JWT_SECRET || 'reshans-fallback-secret-change-in-env';
};

const toBase64Url = (bytes: Uint8Array): string => {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromBase64Url = (str: string): Uint8Array<ArrayBuffer> => {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
};

const getHmacKey = async (usage: 'sign' | 'verify') => {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage]
  );
};

/**
 * Sign a stateless HMAC-SHA256 token compatible with both Edge Middleware and Node API routes.
 */
export async function signStatelessToken(
  payload: Omit<StatelessTokenPayload, 'exp'>,
  ttlSeconds: number
): Promise<string> {
  const fullPayload: StatelessTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const enc = new TextEncoder();
  const body = toBase64Url(enc.encode(JSON.stringify(fullPayload)));
  const key = await getHmacKey('sign');
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  const sig = toBase64Url(new Uint8Array(sigBuf));
  return `${body}.${sig}`;
}

/**
 * Verify a stateless HMAC-SHA256 token signature and expiration.
 */
export async function verifyStatelessToken(
  token: string | undefined | null,
  expectedType?: StatelessTokenType
): Promise<StatelessTokenPayload | null> {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const enc = new TextEncoder();
    const key = await getHmacKey('verify');
    const sigBytes = fromBase64Url(sig);
    const valid = await crypto.subtle.verify('HMAC', key, sigBytes, enc.encode(body));
    if (!valid) return null;

    const decoded = new TextDecoder().decode(fromBase64Url(body));
    const payload = JSON.parse(decoded) as StatelessTokenPayload;

    if (!payload || typeof payload.exp !== 'number') return null;
    if (payload.exp <= Math.floor(Date.now() / 1000)) return null;
    if (expectedType && payload.type !== expectedType) return null;

    return payload;
  } catch {
    return null;
  }
}
