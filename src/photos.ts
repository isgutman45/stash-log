import { db, uid, type Photo } from './db';

const MAX = 1600;
const THUMB = 320;
const QUALITY = 0.8;

async function decode(file: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; close?: () => void }> {
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { src: bmp, w: bmp.width, h: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { src: img, w: img.naturalWidth, h: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function render(src: CanvasImageSource, w: number, h: number, max: number): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, max / Math.max(w, h));
  const cw = Math.round(w * scale);
  const ch = Math.round(h * scale);
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cw, ch);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve({ blob: b, w: cw, h: ch }) : reject(new Error('Could not encode image'))), 'image/jpeg', QUALITY),
  );
}

/** Resizes on the device to max 1600px JPEG plus a 320px thumbnail, and stores both. */
export async function addPhoto(file: File, ownerType: Photo['ownerType'], ownerId: string): Promise<string> {
  const img = await decode(file);
  try {
    const full = await render(img.src, img.w, img.h, MAX);
    const thumb = await render(img.src, img.w, img.h, THUMB);
    const id = uid();
    await db.photos.add({ id, ownerType, ownerId, blob: full.blob, thumb: thumb.blob, w: full.w, h: full.h, createdAt: Date.now() });
    return id;
  } finally {
    img.close?.();
  }
}
