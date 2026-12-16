import { NextResponse } from 'next/server';
import crypto from 'crypto';
import prisma from '@/lib/prisma';
import { extractAdminFromRequest } from '@/lib/auth';
import { deleteMediaByUrl } from '@/lib/mediaStorage';
import { DEFAULT_ARRIVAL_SETS } from '@/data/lookbookDefaults';
import { LookbookSet } from '@/types';

const SETTING_KEY = 'lookbook_sets';

async function readFromSettingFallback(): Promise<LookbookSet[]> {
  try {
    const rec = await prisma.setting.findUnique({ where: { key: SETTING_KEY } });
    if (rec?.value) {
      const parsed = JSON.parse(rec.value);
      if (Array.isArray(parsed)) return parsed;
    } else {
      await prisma.setting.upsert({
        where: { key: SETTING_KEY },
        update: { value: JSON.stringify(DEFAULT_ARRIVAL_SETS) },
        create: { key: SETTING_KEY, value: JSON.stringify(DEFAULT_ARRIVAL_SETS) },
      });
      return DEFAULT_ARRIVAL_SETS;
    }
  } catch (err) {
    console.warn('Lookbook setting fallback read error:', err);
  }
  return DEFAULT_ARRIVAL_SETS;
}

async function writeToSettingFallback(sets: LookbookSet[]): Promise<void> {
  await prisma.setting.upsert({
    where: { key: SETTING_KEY },
    update: { value: JSON.stringify(sets) },
    create: { key: SETTING_KEY, value: JSON.stringify(sets) },
  });
}

function hasLookbookModel(): boolean {
  return Boolean((prisma as any).lookbookSet && typeof (prisma as any).lookbookSet.findMany === 'function');
}

export async function GET() {
  try {
    if (process.env.DATABASE_URL) {
      if (hasLookbookModel()) {
        try {
          let sets = await prisma.lookbookSet.findMany({
            orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
          });

          if (sets.length === 0) {
            const initialized = await prisma.setting.findUnique({ where: { key: 'lookbook_seeded' } });
            if (!initialized) {
              for (let i = 0; i < DEFAULT_ARRIVAL_SETS.length; i++) {
                const def = DEFAULT_ARRIVAL_SETS[i];
                await prisma.lookbookSet.create({
                  data: {
                    id: def.id,
                    lookbookTitle: def.lookbookTitle,
                    lookbookImg: def.lookbookImg,
                    productsJson: JSON.stringify(def.products),
                    isActive: def.isActive,
                    sortOrder: i,
                  },
                });
              }
              await prisma.setting.upsert({
                where: { key: 'lookbook_seeded' },
                update: { value: 'true' },
                create: { key: 'lookbook_seeded', value: 'true' },
              });
              sets = await prisma.lookbookSet.findMany({
                orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
              });
            }
          }

          const mapped = sets.map((s) => {
            let products = [];
            try {
              products = JSON.parse(s.productsJson);
            } catch {
              products = [];
            }
            return {
              id: s.id,
              lookbookTitle: s.lookbookTitle,
              lookbookImg: s.lookbookImg,
              products: Array.isArray(products) ? products : [],
              isActive: s.isActive,
              sortOrder: s.sortOrder,
            };
          });

          return NextResponse.json({ success: true, sets: mapped });
        } catch (modelErr) {
          console.warn('LookbookSet table unavailable, using Setting fallback:', modelErr);
        }
      }

      const fallbackSets = await readFromSettingFallback();
      return NextResponse.json({ success: true, sets: fallbackSets });
    }

    return NextResponse.json({ success: true, sets: DEFAULT_ARRIVAL_SETS });
  } catch (error: any) {
    console.error('Lookbook GET error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch lookbook sets' },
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
    const { lookbookTitle, lookbookImg, products, isActive = true } = body;

    if (!lookbookTitle || !lookbookImg || !Array.isArray(products) || products.length !== 2) {
      return NextResponse.json(
        { success: false, error: 'Lookbook title, left image, and 2 combo products are required' },
        { status: 400 }
      );
    }

    if (hasLookbookModel()) {
      try {
        const created = await prisma.lookbookSet.create({
          data: {
            lookbookTitle: lookbookTitle.trim(),
            lookbookImg,
            productsJson: JSON.stringify(products),
            isActive: Boolean(isActive),
          },
        });
        await prisma.setting.upsert({
          where: { key: 'lookbook_seeded' },
          update: { value: 'true' },
          create: { key: 'lookbook_seeded', value: 'true' },
        });

        return NextResponse.json(
          {
            success: true,
            set: {
              id: created.id,
              lookbookTitle: created.lookbookTitle,
              lookbookImg: created.lookbookImg,
              products,
              isActive: created.isActive,
              sortOrder: created.sortOrder,
            },
          },
          { status: 201 }
        );
      } catch (modelErr) {
        console.warn('LookbookSet POST fallback to Setting:', modelErr);
      }
    }

    const currentSets = await readFromSettingFallback();
    const newSet: LookbookSet = {
      id: `look-${crypto.randomUUID().slice(0, 8)}`,
      lookbookTitle: lookbookTitle.trim(),
      lookbookImg,
      products,
      isActive: Boolean(isActive),
    };
    await writeToSettingFallback([newSet, ...currentSets]);

    return NextResponse.json({ success: true, set: newSet }, { status: 201 });
  } catch (error: any) {
    console.error('Lookbook POST error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to create lookbook set' },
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
    const { id, lookbookTitle, lookbookImg, products, isActive } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: 'Lookbook set ID is required' },
        { status: 400 }
      );
    }

    if (hasLookbookModel()) {
      try {
        const updateData: any = {};
        if (lookbookTitle !== undefined) updateData.lookbookTitle = lookbookTitle.trim();
        if (lookbookImg !== undefined) updateData.lookbookImg = lookbookImg;
        if (products !== undefined) updateData.productsJson = JSON.stringify(products);
        if (isActive !== undefined) updateData.isActive = Boolean(isActive);

        const updated = await prisma.lookbookSet.update({
          where: { id },
          data: updateData,
        });

        let parsedProducts = products;
        if (!parsedProducts) {
          try {
            parsedProducts = JSON.parse(updated.productsJson);
          } catch {
            parsedProducts = [];
          }
        }

        return NextResponse.json({
          success: true,
          set: {
            id: updated.id,
            lookbookTitle: updated.lookbookTitle,
            lookbookImg: updated.lookbookImg,
            products: parsedProducts,
            isActive: updated.isActive,
            sortOrder: updated.sortOrder,
          },
        });
      } catch (modelErr) {
        console.warn('LookbookSet PUT fallback to Setting:', modelErr);
      }
    }

    const currentSets = await readFromSettingFallback();
    let updatedSet: LookbookSet | null = null;
    const nextSets = currentSets.map((s) => {
      if (s.id !== id) return s;
      updatedSet = {
        ...s,
        ...(lookbookTitle !== undefined ? { lookbookTitle: lookbookTitle.trim() } : {}),
        ...(lookbookImg !== undefined ? { lookbookImg } : {}),
        ...(products !== undefined ? { products } : {}),
        ...(isActive !== undefined ? { isActive: Boolean(isActive) } : {}),
      };
      return updatedSet;
    });
    if (!updatedSet) {
      return NextResponse.json({ success: false, error: 'Lookbook set not found' }, { status: 404 });
    }
    await writeToSettingFallback(nextSets);
    return NextResponse.json({ success: true, set: updatedSet });
  } catch (error: any) {
    console.error('Lookbook PUT error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to update lookbook set' },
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
        { success: false, error: 'Lookbook set ID is required' },
        { status: 400 }
      );
    }

    if (hasLookbookModel()) {
      try {
        const existing = await prisma.lookbookSet.findUnique({ where: { id } });
        if (existing) {
          await prisma.lookbookSet.delete({ where: { id } });
          const urlsToDelete = new Set<string>();
          if (existing.lookbookImg) urlsToDelete.add(existing.lookbookImg);
          try {
            const prods = JSON.parse(existing.productsJson);
            if (Array.isArray(prods)) {
              for (const p of prods) if (p?.image) urlsToDelete.add(p.image);
            }
          } catch {}
          await Promise.allSettled([...urlsToDelete].map((u) => deleteMediaByUrl(u)));
          return NextResponse.json({ success: true, message: 'Lookbook set deleted' });
        }
      } catch (modelErr) {
        console.warn('LookbookSet DELETE fallback to Setting:', modelErr);
      }
    }

    const currentSets = await readFromSettingFallback();
    const target = currentSets.find((s) => s.id === id);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Lookbook set not found' }, { status: 404 });
    }
    await writeToSettingFallback(currentSets.filter((s) => s.id !== id));
    const urlsToDelete = new Set<string>();
    if (target.lookbookImg) urlsToDelete.add(target.lookbookImg);
    for (const p of target.products || []) if (p?.image) urlsToDelete.add(p.image);
    await Promise.allSettled([...urlsToDelete].map((u) => deleteMediaByUrl(u)));

    return NextResponse.json({ success: true, message: 'Lookbook set deleted' });
  } catch (error: any) {
    console.error('Lookbook DELETE error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to delete lookbook set' },
      { status: 500 }
    );
  }
}
