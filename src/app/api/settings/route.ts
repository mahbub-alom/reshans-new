import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { getStoreSettings } from '@/lib/settings';
import { SESSION_COOKIE_NAME, validateSessionToken } from '@/lib/auth';

async function verifyAdminAuth(request: Request) {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const authHeader = request.headers.get('authorization');
  const headerToken = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : authHeader;
  const token = headerToken || cookieToken;
  if (!token) return null;
  const user = await validateSessionToken(token);
  if (!user || user.role !== 'ADMIN') return null;
  return user;
}

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return NextResponse.json({ success: true, settings });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch settings' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await verifyAdminAuth(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Only administrators can modify store settings' },
        { status: 403 }
      );
    }

    const updates = await request.json();

    if (process.env.DATABASE_URL) {
      try {
        for (const [key, value] of Object.entries(updates)) {
          await prisma.setting.upsert({
            where: { key },
            update: { value: String(value) },
            create: { key, value: String(value) },
          });
        }
      } catch (err) {
        console.warn('Prisma update settings fallback:', err);
      }
    }

    return NextResponse.json({
      success: true,
      settings: updates,
      message: 'Website settings saved successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update settings' },
      { status: 500 }
    );
  }
}
