import { NextResponse } from 'next/server';
import {
  saveOptimizedImage,
  saveVideoFile,
  deleteMediaByUrl,
} from '@/lib/mediaStorage';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const location = (formData.get('location') as string | null) || 'products';

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No media file provided' },
        { status: 400 }
      );
    }

    const isVideo = file.type.startsWith('video/');

    if (isVideo) {
      const savedVideo = await saveVideoFile(file, location);
      return NextResponse.json({
        success: true,
        url: savedVideo.url,
        path: savedVideo.relativePath,
        resourceType: 'video',
      });
    }

    const saved = await saveOptimizedImage(file, location);

    return NextResponse.json({
      success: true,
      url: saved.url,
      urls: saved.urls,
      paths: saved.paths,
      resourceType: 'image',
    });
  } catch (error: any) {
    console.error('Media upload error:', error);
    const status = /invalid|exceeds|allowed|limit/i.test(error?.message || '') ? 400 : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'Media upload failed' },
      { status }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    let targetUrl = searchParams.get('url');

    if (!targetUrl) {
      try {
        const body = await request.json();
        targetUrl = body?.url;
      } catch {
        // no json body
      }
    }

    if (!targetUrl) {
      return NextResponse.json(
        { success: false, error: 'Media URL or path is required' },
        { status: 400 }
      );
    }

    const deletedCount = await deleteMediaByUrl(targetUrl);
    return NextResponse.json({
      success: true,
      deletedCount,
    });
  } catch (error: any) {
    console.error('Media delete error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Media deletion failed' },
      { status: 500 }
    );
  }
}
