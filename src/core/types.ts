export type NoteMode = 'edit' | 'new';
export const MODE_LABEL: Record<NoteMode, string> = { edit: '改照片', new: '生新圖' };

export interface PromptNote {
  id: string;
  schemaVersion: 2;
  title: string;
  body: string;
  /** 怎麼用：edit 要上傳自己的照片，new 貼上就能用。 */
  mode?: NoteMode;
  /** 拍什麼；沒選就是未分類。 */
  category?: string;
  /** 風格標籤。 */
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
  /** 備份用：含已刪除標記的全部資料。 */
  dump(): Promise<{ notes: PromptNote[]; images: ImageAsset[] }>;
  /** 匯入：回傳實際寫入的筆數。 */
  merge(notes: PromptNote[], images: ImageAsset[]): Promise<number>;
}

export const BODY_LIMIT = 8000;
export const UNSORTED = '未分類';

/** 第一版的筆記：第一個標籤當「拍什麼」，其餘留作風格。 */
export function upgradeNote(note: Omit<PromptNote, 'schemaVersion'> & { schemaVersion: number }): PromptNote {
  if (note.schemaVersion === 2) return { ...note, schemaVersion: 2 };
  const [category, ...tags] = note.tags;
  return { ...note, schemaVersion: 2, category, tags };
}

export const noteTitle = (note: Pick<PromptNote, 'title' | 'body'>) =>
  note.title.trim() || note.body.trim().slice(0, 20);

export const isWebUrl = (value: string) => /^https?:\/\/\S+$/i.test(value);
