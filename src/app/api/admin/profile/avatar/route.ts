import { NextResponse } from 'next/server';
import { extractAdminFromRequest } from '@/lib/auth';
import { saveOptimizedImage } from '@/lib/mediaStorage';

export async function POST(request: Request) {
  try {
    const admin = await extractAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin access required' },
        { status: 403 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: 'No file provided' },
        { status: 400 }
      );
    }

    const saved = await saveOptimizedImage(file, 'profiles');

    return NextResponse.json({
      success: true,
      url: saved.urls.thumbnail,
      urls: saved.urls,
      paths: saved.paths,
      message: 'Profile photo uploaded and optimized successfully',
    });
  } catch (error: any) {
    console.error('Avatar upload error:', error);
    const status = /invalid|exceeds|allowed|limit/i.test(error?.message || '') ? 400 : 500;
    return NextResponse.json(
      { success: false, error: error.message || 'File upload error' },
      { status }
    );
  }
}
