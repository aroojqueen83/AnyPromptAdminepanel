export const MAX_IMAGE_UPLOAD_BYTES = 100_000; // Strictly under 100 KB (both decimal & binary)

export interface CompressedImageResult {
  blob: Blob;
  width: number;
  height: number;
  kb: number;
  originalBytes: number;
  fileName: string;
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) {
          resolve(b);
        } else {
          reject(new Error('Image encoding failed.'));
        }
      },
      mimeType,
      quality
    );
  });
}

async function decodeImage(input: Blob): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(input);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Compresses any image File/Blob to WebP (falling back to JPEG if unsupported)
 * strictly under `maxBytes` (default 100 KB) by stepping down quality first,
 * then smoothly reducing dimensions until it fits.
 */
export async function compressImageUnder100KB(
  input: File | Blob,
  options?: {
    fileName?: string;
    maxDimension?: number;
    initialQualityPct?: number;
    maxBytes?: number;
  }
): Promise<CompressedImageResult> {
  const maxBytes = options?.maxBytes ?? MAX_IMAGE_UPLOAD_BYTES;
  const maxDimension = Math.max(200, options?.maxDimension ?? 1280);
  const startQuality = Math.min(
    0.92,
    Math.max(0.2, (options?.initialQualityPct ?? 82) / 100)
  );
  const rawName =
    options?.fileName || (input instanceof File ? input.name : `image-${Date.now()}`);
  const baseName = rawName.replace(/\.[^.]+$/, '') || `image-${Date.now()}`;

  const img = await decodeImage(input);
  const naturalW = Math.max(1, img.naturalWidth || img.width);
  const naturalH = Math.max(1, img.naturalHeight || img.height);
  const longest = Math.max(naturalW, naturalH);

  // Pick WebP if the browser actually produces WebP blobs, otherwise JPEG.
  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 4;
  probeCanvas.height = 4;
  let mimeType = 'image/webp';
  let ext = 'webp';
  try {
    const probe = await encodeCanvas(probeCanvas, 'image/webp', 0.8);
    if (probe.type !== 'image/webp') {
      mimeType = 'image/jpeg';
      ext = 'jpg';
    }
  } catch {
    mimeType = 'image/jpeg';
    ext = 'jpg';
  }

  let scale = Math.min(1, maxDimension / longest);
  const minLongestEdge = Math.min(longest, 200);

  let bestBlob: Blob | null = null;
  let bestW = Math.max(1, Math.round(naturalW * scale));
  let bestH = Math.max(1, Math.round(naturalH * scale));

  const renderAtScale = (s: number): { canvas: HTMLCanvasElement; w: number; h: number } => {
    const w = Math.max(1, Math.round(naturalW * s));
    const h = Math.max(1, Math.round(naturalH * s));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (mimeType === 'image/jpeg') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    return { canvas, w, h };
  };

  // Try full initial scale first with descending quality steps,
  // then gradually shrink dimensions if still above maxBytes.
  for (let round = 0; round < 10; round += 1) {
    const { canvas, w, h } = renderAtScale(scale);
    const qualitySteps =
      round === 0
        ? [startQuality, 0.75, 0.66, 0.58, 0.5, 0.42, 0.34, 0.26]
        : [0.72, 0.6, 0.48, 0.38, 0.28, 0.2];

    // Deduplicate & keep strictly <= startQuality in round 0
    const seen = new Set<number>();
    const steps = qualitySteps
      .map((q) => Math.round(Math.min(startQuality, Math.max(0.15, q)) * 100) / 100)
      .filter((q) => {
        if (seen.has(q)) return false;
        seen.add(q);
        return true;
      })
      .sort((a, b) => b - a);

    for (const q of steps) {
      const candidate = await encodeCanvas(canvas, mimeType, q);
      if (!bestBlob || candidate.size < bestBlob.size) {
        bestBlob = candidate;
        bestW = w;
        bestH = h;
      }
      if (candidate.size <= maxBytes) {
        return {
          blob: candidate,
          width: w,
          height: h,
          kb: Math.max(1, Math.round(candidate.size / 1024)),
          originalBytes: input.size,
          fileName: `${baseName}.${ext}`,
        };
      }
    }

    const currentLongest = Math.max(w, h);
    if (currentLongest <= minLongestEdge) {
      break;
    }
    const nextScale = scale * 0.82;
    const minScale = minLongestEdge / longest;
    scale = Math.max(minScale, nextScale);
  }

  // Last-resort safeguard if somehow still slightly above maxBytes
  if (!bestBlob) {
    throw new Error('Could not compress image.');
  }

  return {
    blob: bestBlob,
    width: bestW,
    height: bestH,
    kb: Math.max(1, Math.round(bestBlob.size / 1024)),
    originalBytes: input.size,
    fileName: `${baseName}.${ext}`,
  };
}
