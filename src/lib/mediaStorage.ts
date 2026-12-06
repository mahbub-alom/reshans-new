import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';

export type MediaLocation = 'profiles' | 'products' | 'categories' | 'banners' | 'general';

const ALLOWED_LOCATIONS = new Set<MediaLocation>([
  'profiles',
  'products',
  'categories',
  'banners',
  'general',
]);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpeg', '.jpg', '.png', '.webp']);

export const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_VIDEO_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

/**
 * Persistent storage directory OUTSIDE the Next.js project and build directory.
 * Defaults to ../reshans-media/src/new-folders relative to project root,
 * or overrides via MEDIA_STORAGE_DIR env var on Hostinger VPS.
 */
export function getMediaStorageRoot(): string {
  if (process.env.MEDIA_STORAGE_DIR) {
    return path.resolve(process.cwd(), process.env.MEDIA_STORAGE_DIR);
  }
  return path.resolve(process.cwd(), '..', 'reshans-media', 'src', 'new-folders');
}

/**
 * Public URL base served by Nginx in production (e.g. https://mydomain.com/src/new-folders)
 * or Next.js rewrite fallback in local development (/src/new-folders).
 */
export function getMediaPublicBaseUrl(): string {
  const configured = process.env.MEDIA_PUBLIC_URL || process.env.NEXT_PUBLIC_MEDIA_PUBLIC_URL;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return '/src/new-folders';
}

export function sanitizeLocation(raw?: string | null): MediaLocation {
  const normalized = (raw || 'general').trim().toLowerCase() as MediaLocation;
  return ALLOWED_LOCATIONS.has(normalized) ? normalized : 'general';
}

export interface OptimizedImageResult {
  url: string;
  urls: {
    thumbnail: string;
    listing: string;
    detail: string;
  };
  paths: {
    thumbnail: string;
    listing: string;
    detail: string;
  };
}

export function validateImageFile(file: File): { valid: true } | { valid: false; error: string } {
  const ext = path.extname(file.name || '').toLowerCase();
  const mime = (file.type || '').toLowerCase();

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) && !ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: 'Invalid image format. Only JPEG, JPG, PNG, and WebP files are allowed.',
    };
  }

  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return {
      valid: false,
      error: `Image size exceeds 10 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }

  return { valid: true };
}

/**
 * Validates, optimizes, converts to WebP, generates 3 sizes (400x400, 800x800, 1600x1600),
 * and writes them to persistent VPS storage outside the Next.js project.
 */
export async function saveOptimizedImage(
  file: File,
  rawLocation?: string | null
): Promise<OptimizedImageResult> {
  const check = validateImageFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }

  const location = sanitizeLocation(rawLocation);
  const storageRoot = getMediaStorageRoot();
  const targetDir = path.join(storageRoot, location);
  await fs.mkdir(targetDir, { recursive: true });

  const inputBuffer = Buffer.from(await file.arrayBuffer());
  const uniqueBase = `${location}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

  const thumbName = `${uniqueBase}-400.webp`;
  const listingName = `${uniqueBase}-800.webp`;
  const detailName = `${uniqueBase}-1600.webp`;

  const resizeFit = location === 'profiles' ? 'cover' : 'inside';

  const basePipeline = sharp(inputBuffer).rotate();

  const [thumbBuf, listingBuf, detailBuf] = await Promise.all([
    basePipeline
      .clone()
      .resize(400, 400, { fit: resizeFit, withoutEnlargement: true })
      .webp({ quality: 80, effort: 4 })
      .toBuffer(),
    basePipeline
      .clone()
      .resize(800, 800, { fit: resizeFit, withoutEnlargement: true })
      .webp({ quality: 82, effort: 4 })
      .toBuffer(),
    basePipeline
      .clone()
      .resize(1600, 1600, { fit: resizeFit, withoutEnlargement: true })
      .webp({ quality: 85, effort: 4 })
      .toBuffer(),
  ]);

  await Promise.all([
    fs.writeFile(path.join(targetDir, thumbName), thumbBuf),
    fs.writeFile(path.join(targetDir, listingName), listingBuf),
    fs.writeFile(path.join(targetDir, detailName), detailBuf),
  ]);

  const publicBase = getMediaPublicBaseUrl();

  return {
    url: `${publicBase}/${location}/${listingName}`,
    urls: {
      thumbnail: `${publicBase}/${location}/${thumbName}`,
      listing: `${publicBase}/${location}/${listingName}`,
      detail: `${publicBase}/${location}/${detailName}`,
    },
    paths: {
      thumbnail: `${location}/${thumbName}`,
      listing: `${location}/${listingName}`,
      detail: `${location}/${detailName}`,
    },
  };
}

/**
 * Saves a video file to persistent VPS storage outside the Next.js project.
 */
export async function saveVideoFile(
  file: File,
  rawLocation?: string | null
): Promise<{ url: string; relativePath: string }> {
  if (!file.type.startsWith('video/')) {
    throw new Error('Only valid video files are permitted.');
  }
  if (file.size > MAX_VIDEO_UPLOAD_BYTES) {
    throw new Error('Video size must not exceed 25 MB.');
  }

  const location = sanitizeLocation(rawLocation || 'products');
  const storageRoot = getMediaStorageRoot();
  const targetDir = path.join(storageRoot, location);
  await fs.mkdir(targetDir, { recursive: true });

  const ext = path.extname(file.name || '').toLowerCase() || '.mp4';
  const safeExt = ['.mp4', '.webm', '.mov'].includes(ext) ? ext : '.mp4';
  const filename = `${location}-vid-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`;

  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(path.join(targetDir, filename), buffer);

  const publicBase = getMediaPublicBaseUrl();
  return {
    url: `${publicBase}/${location}/${filename}`,
    relativePath: `${location}/${filename}`,
  };
}

/**
 * Safely resolves a relative path inside MEDIA_STORAGE_DIR, preventing directory traversal.
 */
export function resolveSafeMediaPath(segments: string[]): string | null {
  if (!segments || segments.length < 2) return null;
  const cleaned = segments.map((s) => decodeURIComponent(s).replace(/\\/g, '/'));
  if (cleaned.some((s) => s === '..' || s.includes('..') || s.startsWith('/'))) {
    return null;
  }

  const storageRoot = getMediaStorageRoot();
  const resolved = path.resolve(storageRoot, ...cleaned);
  if (!resolved.startsWith(storageRoot + path.sep)) {
    return null;
  }
  return resolved;
}

/**
 * Deletes an uploaded media file (and all its generated -400 / -800 / -1600 WebP variants)
 * from persistent VPS storage given its public URL or relative path.
 */
export async function deleteMediaByUrl(urlOrPath: string): Promise<number> {
  if (!urlOrPath) return 0;

  let pathname = urlOrPath;
  try {
    if (/^https?:\/\//i.test(urlOrPath)) {
      pathname = new URL(urlOrPath).pathname;
    }
  } catch {
    // treat as relative path
  }

  const decoded = decodeURIComponent(pathname).replace(/\\/g, '/');
  const marker = '/src/new-folders/';
  const idx = decoded.indexOf(marker);
  const relPath = idx !== -1 ? decoded.slice(idx + marker.length) : decoded.replace(/^\/+/, '');

  const parts = relPath.split('/').filter(Boolean);
  if (parts.length < 2) return 0;

  const targetFile = resolveSafeMediaPath(parts);
  if (!targetFile) return 0;

  const dir = path.dirname(targetFile);
  const baseName = path.basename(targetFile);
  const variantMatch = baseName.match(/^(.+)-(400|800|1600)\.webp$/);

  const filesToDelete = variantMatch
    ? [
        path.join(dir, `${variantMatch[1]}-400.webp`),
        path.join(dir, `${variantMatch[1]}-800.webp`),
        path.join(dir, `${variantMatch[1]}-1600.webp`),
      ]
    : [targetFile];

  let deletedCount = 0;
  for (const filePath of filesToDelete) {
    try {
      await fs.unlink(filePath);
      deletedCount++;
    } catch (err: any) {
      if (err?.code !== 'ENOENT') {
        console.warn('Could not delete media file:', filePath, err);
      }
    }
  }

  return deletedCount;
}
