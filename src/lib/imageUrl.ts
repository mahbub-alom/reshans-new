export type ImageVariant = 'thumbnail' | 'listing' | 'detail';

const VARIANT_WIDTH: Record<ImageVariant, string> = {
  thumbnail: '400',
  listing: '800',
  detail: '1600',
};

/**
 * Resolves the appropriate WebP size variant (-400, -800, -1600) for VPS-hosted images.
 * Non-variant URLs (e.g. legacy static assets) are returned unchanged.
 */
export function getImageVariant(url: string | undefined | null, variant: ImageVariant): string {
  if (!url) return '';
  return url.replace(/-(400|800|1600)\.webp(\?.*)?$/i, `-${VARIANT_WIDTH[variant]}.webp$2`);
}
