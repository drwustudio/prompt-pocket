/** 預設標籤裡有兩個有特殊用途：「改照片」的筆記使用時會提醒先上傳照片。 */
export const TAG_EDIT = '改照片';
export const TAG_NEW = '生新圖';
export const UNSORTED = '未分類';

export interface PromptNote {
  id: string;
  schemaVersion: 3;
  title: string;
  body: string;
  /** 使用者自己的標籤，可多選；沒有標籤就是未分類。 */
  tags: string[];
  imageId?: string;
  sourceUrl?: string;
  isExample: boolean;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface ImageAsset {
  id: string;
  blob: Blob;
  mime: string;
  width: number;
  height: number;
}

export interface NoteRepository {
  /** 未刪除的筆記，最近用過或改過的排前面。 */
  list(): Promise<PromptNote[]>;
  get(id: string): Promise<PromptNote | undefined>;
  getImage(id: string): Promise<ImageAsset | undefined>;
  save(note: PromptNote, image?: ImageAsset): Promise<void>;
  remove(id: string): Promise<void>;
  restore(id: string): Promise<void>;
  markUsed(id: string): Promise<void>;
  /** 改名、合併或刪除標籤：對每筆筆記的標籤套用同一個轉換。 */
  retag(change: (tags: string[]) => string[]): Promise<void>;
  /** 備份用：含已刪除標記的全部資料。 */
  dump(): Promise<{ notes: PromptNote[]; images: ImageAsset[] }>;
  /** 匯入：回傳實際寫入的筆數。 */
  merge(notes: PromptNote[], images: ImageAsset[]): Promise<number>;
}

export const BODY_LIMIT = 8000;

export const noteTitle = (note: Pick<PromptNote, 'title' | 'body'>) =>
  note.title.trim() || note.body.trim().slice(0, 20);

export const isWebUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);

type LegacyNote = Omit<PromptNote, 'schemaVersion'> & { schemaVersion: number; category?: string; mode?: string };

/**
 * 舊版筆記轉成單一標籤：第 1 版第一個標籤是「拍什麼」；
 * 第 2 版另有「拍什麼」「怎麼用」兩個欄位，都併進標籤。
 */
export function upgradeNote(raw: LegacyNote): PromptNote {
  const { category, mode, ...note } = raw;
  const legacy = raw.schemaVersion < 3 ? [category, mode === 'edit' ? TAG_EDIT : mode === 'new' ? TAG_NEW : undefined] : [];
  const tags = [...new Set([...legacy.filter((t): t is string => Boolean(t)), ...raw.tags])];
  return { ...note, schemaVersion: 3, tags };
}
