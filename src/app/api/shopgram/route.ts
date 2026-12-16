import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { extractAdminFromRequest } from '@/lib/auth';
import { deleteMediaByUrl } from '@/lib/mediaStorage';
import { SHOPGRAM_IMAGES } from '@/data/products';
import { ShopgramItem } from '@/types';

const SETTING_KEY = 'shopgram_posts';

const buildDefaultShopgram = (): ShopgramItem[] =>
  SHOPGRAM_IMAGES.map((img, idx) => ({
    id: `sg-default-${idx + 1}`,
    image: img,
    socialUrl: 'https://www.instagram.com/reshansclothing/',
    caption: 'Follow on Instagram',
    isActive: true,
  }));

async function readShopgram(): Promise<ShopgramItem[]> {
  if (!process.env.DATABASE_URL) return buildDefaultShopgram();

  try {
    const rec = await prisma.setting.findUnique({ where: { key: SETTING_KEY } });
    if (rec?.value) {
      const parsed = JSON.parse(rec.value);
      if (Array.isArray(parsed)) return parsed;
    } else {
      const defaults = buildDefaultShopgram();
      await prisma.setting.upsert({
        where: { key: SETTING_KEY },
        update: { value: JSON.stringify(defaults) },
        create: { key: SETTING_KEY, value: JSON.stringify(defaults) },
      });
      return defaults;
    }
  } catch (err) {
    console.warn('Shopgram DB read fallback:', err);
  }
  return buildDefaultShopgram();
}

async function writeShopgram(items: ShopgramItem[]): Promise<void> {
  await prisma.setting.upsert({
    where: { key: SETTING_KEY },
    update: { value: JSON.stringify(items) },
    create: { key: SETTING_KEY, value: JSON.stringify(items) },
  });
}

export async function GET() {
  try {
    const items = await readShopgram();
    return NextResponse.json({ success: true, items });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch shopgram posts' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Administrator privileges required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { image, socialUrl, caption, isActive = true } = body;

    if (!image || !socialUrl?.trim()) {
      return NextResponse.json(
        { success: false, error: 'Image and social media link are required' },
        { status: 400 }
      );
    }

    const current = await readShopgram();
    const newItem: ShopgramItem = {
      id: `sg-${crypto.randomUUID().slice(0, 8)}`,
      image,
      socialUrl: socialUrl.trim(),
      caption: caption?.trim() || 'View Social Post',
      isActive: Boolean(isActive),
    };

    await writeShopgram([newItem, ...current]);
    return NextResponse.json({ success: true, item: newItem }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create shopgram post' },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Administrator privileges required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { id, image, socialUrl, caption, isActive } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Shopgram item ID is required' },
        { status: 400 }
      );
    }

    const current = await readShopgram();
    let updatedItem: ShopgramItem | null = null;
    const next = current.map((it) => {
      if (it.id !== id) return it;
      updatedItem = {
        ...it,
        ...(image !== undefined ? { image } : {}),
        ...(socialUrl !== undefined ? { socialUrl: socialUrl.trim() } : {}),
        ...(caption !== undefined ? { caption: caption.trim() } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      };
      return updatedItem;
    });

    if (!updatedItem) {
      return NextResponse.json({ success: false, error: 'Shopgram post not found' }, { status: 404 });
    }

    await writeShopgram(next);
    return NextResponse.json({ success: true, item: updatedItem });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update shopgram post' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Administrator privileges required' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Shopgram item ID is required' },
        { status: 400 }
      );
    }

    const current = await readShopgram();
    const target = current.find((it) => it.id === id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Shopgram post not found' }, { status: 404 });
    }

    await writeShopgram(current.filter((it) => it.id !== id));
    if (target.image) {
      await deleteMediaByUrl(target.image);
    }

    return NextResponse.json({ success: true, message: 'Shopgram post deleted' });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete shopgram post' },
      { status: 500 }
    );
  }
}
