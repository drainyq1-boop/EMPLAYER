const colorCache = new Map<string, string>();

/**
 * Computes a saturation-weighted dominant color from raw RGBA pixel bytes
 * (e.g., from a 10x10 offscreen canvas), gently lifting overly dark hues for obsidian contrast.
 */
export function computeDominantHexFromPixels(
  data: ArrayLike<number>,
  fallbackHex = '#20B982'
): string {
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let totalWeight = 0;

  for (let i = 0; i + 3 < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 64) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const saturation = max === 0 ? 0 : (max - min) / max;
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

    // Favor vibrant midtones over pitch-black or blown-out white pixels
    const lumWeight = 1 - Math.abs(luminance - 0.45) * 1.1;
    const weight = Math.max(0.08, (0.25 + saturation * 2.2) * Math.max(0.2, lumWeight));

    sumR += r * weight;
    sumG += g * weight;
    sumB += b * weight;
    totalWeight += weight;
  }

  if (totalWeight <= 0) return fallbackHex;

  const avgR = sumR / totalWeight;
  const avgG = sumG / totalWeight;
  const avgB = sumB / totalWeight;

  // Gently lift ultra-dark hues so radial ambient glow stays legible on #020504
  const maxCh = Math.max(avgR, avgG, avgB, 1);
  const lift = maxCh < 105 ? 128 / maxCh : 1;
  const lr = Math.min(225, Math.round(avgR * lift));
  const lg = Math.min(232, Math.round(avgG * lift));
  const lb = Math.min(225, Math.round(avgB * lift));

  return `#${lr.toString(16).padStart(2, '0')}${lg.toString(16).padStart(2, '0')}${lb.toString(16).padStart(2, '0')}`;
}

/**
 * Lightweight 10x10 canvas dominant color extractor.
 * Draws the album image into 100 pixels, weights vibrant midtones, caches the hex result,
 * and gracefully falls back when CORS blocks pixel reads.
 */
export function extractDominantColor(
  imageUrl: string | undefined,
  fallbackHex = '#20B982'
): Promise<string> {
  if (!imageUrl || typeof document === 'undefined') {
    return Promise.resolve(fallbackHex);
  }
  const cached = colorCache.get(imageUrl);
  if (cached) return Promise.resolve(cached);

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';

    const finish = (hex: string) => {
      colorCache.set(imageUrl, hex);
      resolve(hex);
    };

    img.onload = () => {
      try {
        const size = 10;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(fallbackHex);
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        finish(computeDominantHexFromPixels(data, fallbackHex));
      } catch {
        finish(fallbackHex);
      }
    };

    img.onerror = () => finish(fallbackHex);
    img.src = imageUrl;
  });
}
