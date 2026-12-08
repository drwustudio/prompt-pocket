import { getPref, setPref } from './prefs';
import { TAG_EDIT, TAG_NEW } from './types';

export const DEFAULT_TAGS = ['人像', '商品', '風景', '插畫', '頭貼', TAG_EDIT, TAG_NEW];

export const cleanTag = (name: string) => name.trim().slice(0, 20);

/** 標籤清單（含還沒有筆記使用的）放在這支手機的小設定裡；沒設定過就用預設。 */
export function registry(): string[] {
  try {
    const list: unknown = JSON.parse(getPref('tags') ?? 'null');
    if (Array.isArray(list) && list.every((t) => typeof t === 'string')) return list;
  } catch {
    /* 用預設 */
  }
  return DEFAULT_TAGS;
}

export function saveRegistry(list: string[]) {
  setPref('tags', JSON.stringify([...new Set(list.map(cleanTag).filter(Boolean))]));
}

export const addTags = (names: string[]) => saveRegistry([...registry(), ...names]);

/** 清單順序為準，再補上筆記用到但清單沒有的（例如匯入的）。 */
export const orderedTags = (used: string[]) => [...new Set([...registry(), ...used])];
