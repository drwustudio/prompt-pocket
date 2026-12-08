import type { ImageAsset } from './types';

const MAX_SIDE = 1280;

const encode = (canvas: HTMLCanvasElement, type: string) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.82));

/** 縮小後重新編碼；原圖與拍攝資訊（EXIF）不保存。 */
export async function compressImage(file: File): Promise<ImageAsset> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas unavailable');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let blob = await encode(canvas, 'image/webp');
  if (blob?.type !== 'image/webp') blob = await encode(canvas, 'image/jpeg');
  if (!blob) throw new Error('encode failed');
  return { id: crypto.randomUUID(), blob, mime: blob.type, width: canvas.width, height: canvas.height };
}
