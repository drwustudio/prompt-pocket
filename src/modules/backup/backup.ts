import { BODY_LIMIT, isWebUrl, upgradeNote, type ImageAsset, type PromptNote } from '../../core/types';

export const BACKUP_LIMIT = 100 * 1024 * 1024;
const MIMES = ['image/webp', 'image/jpeg', 'image/png'];

type StoredImage = Omit<ImageAsset, 'blob'> & { data: string };

const toBase64 = async (blob: Blob) => {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
};

export async function buildBackup(notes: PromptNote[], images: ImageAsset[]): Promise<string> {
  const stored: StoredImage[] = [];
  for (const { blob, ...rest } of images) stored.push({ ...rest, data: await toBase64(blob) });
  return JSON.stringify({ app: 'prompt-pocket', formatVersion: 1, exportedAt: new Date().toISOString(), notes, images: stored });
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;
const isDate = (v: unknown): v is string => isText(v, 40) && !Number.isNaN(Date.parse(v));
const optional = <T>(v: unknown, check: (x: unknown) => x is T): T | undefined => (check(v) ? v : undefined);

const fail = (reason: string): never => {
  throw new Error(reason);
};

function readNote(raw: unknown): PromptNote {
  if (!isRecord(raw)) return fail('備份裡有無法辨識的筆記');
  const { id, title, body, tags, createdAt, updatedAt, sourceUrl } = raw;
  if (!isText(id, 100) || !id || !isText(title, 200) || !isText(body, BODY_LIMIT) || !body) return fail('備份裡有筆記缺少必要內容');
  if (!Array.isArray(tags) || !tags.every((t) => isText(t, 20))) return fail('備份裡有筆記的標籤格式錯誤');
  if (!isDate(createdAt) || !isDate(updatedAt)) return fail('備份裡有筆記的時間格式錯誤');
  return upgradeNote({
    id,
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1,
    title,
    body,
    tags: tags as string[],
    mode: isText(raw.mode, 10) ? raw.mode : undefined,
    category: optional(raw.category, (v): v is string => isText(v, 20)),
    createdAt,
    updatedAt,
    isExample: raw.isExample === true,
    imageId: optional(raw.imageId, (v): v is string => isText(v, 100)),
    sourceUrl: isText(sourceUrl, 500) && isWebUrl(sourceUrl) ? sourceUrl : undefined,
    lastUsedAt: optional(raw.lastUsedAt, isDate),
    deletedAt: optional(raw.deletedAt, isDate),
  });
}

function readImage(raw: unknown): ImageAsset {
  if (!isRecord(raw)) return fail('備份裡有無法辨識的圖片');
  const { id, mime, data, width, height } = raw;
  if (!isText(id, 100) || typeof mime !== 'string' || !MIMES.includes(mime) || typeof data !== 'string') return fail('備份裡有圖片格式不支援');
  let binary = '';
  try {
    binary = atob(data);
  } catch {
    fail('備份裡有圖片損毀');
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return { id, mime, blob: new Blob([bytes], { type: mime }), width: Number(width) || 0, height: Number(height) || 0 };
}

/** 整份通過檢查才回傳；任何一筆有問題就丟出可以顯示給使用者的原因。 */
export function parseBackup(text: string): { notes: PromptNote[]; images: ImageAsset[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return fail('這不是備份檔（讀不出內容）');
  }
  if (!isRecord(data) || data.app !== 'prompt-pocket') return fail('這不是這個工具匯出的備份檔');
  if (data.formatVersion !== 1) return fail('備份檔版本較新，請先重新整理頁面再試');
  if (!Array.isArray(data.notes) || !Array.isArray(data.images)) return fail('備份檔內容不完整');
  return { notes: data.notes.map(readNote), images: data.images.map(readImage) };
}
