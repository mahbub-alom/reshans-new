import fs from 'fs/promises';
import path from 'path';
import { NextResponse } from 'next/server';
import { resolveSafeMediaPath } from '@/lib/mediaStorage';

const MIME_MAP: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: segments } = await context.params;
    const filePath = resolveSafeMediaPath(segments);

    if (!filePath) {
      return NextResponse.json({ error: 'Invalid media path' }, { status: 400 });
    }

    const buffer = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err: any) {
    if (err?.code === 'ENOENT') {
      return NextResponse.json({ error: 'Media not found' }, { status: 404 });
    }
    console.error('Media serve error:', err);
    return NextResponse.json({ error: 'Failed to read media' }, { status: 500 });
  }
}
