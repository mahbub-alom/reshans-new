import prisma from '@/lib/prisma';
import { INITIAL_SETTINGS } from '@/data/adminInitialData';
import type { WebsiteSettings } from '@/types';

/**
 * Fetches website settings from the database and merges them with INITIAL_SETTINGS.
 * Falls back to INITIAL_SETTINGS when DATABASE_URL is unset or the query fails.
 */
export async function getStoreSettings(): Promise<WebsiteSettings> {
  if (!process.env.DATABASE_URL) {
    return INITIAL_SETTINGS;
  }

  try {
    const settings = await prisma.setting.findMany();
    if (settings && settings.length > 0) {
      const map: Record<string, unknown> = {};
      settings.forEach((s) => {
        if (s.key.startsWith('admin_passcode')) return;
        const val = s.value;
        if (val === 'true') map[s.key] = true;
        else if (val === 'false') map[s.key] = false;
        else if (
          !isNaN(Number(val)) &&
          val.trim() !== '' &&
          !val.startsWith('0') &&
          !val.startsWith('+') &&
          s.key !== 'phone'
        ) {
          map[s.key] = Number(val);
        } else {
          map[s.key] = val;
        }
      });
      return { ...INITIAL_SETTINGS, ...map } as WebsiteSettings;
    }
  } catch (err) {
    console.warn('Prisma settings fallback:', err);
  }

  return INITIAL_SETTINGS;
}
