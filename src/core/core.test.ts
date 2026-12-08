import { describe, expect, it } from 'vitest';
import { buildBackup, parseBackup } from '../modules/backup/backup';
import { examples } from './examples';
import { shouldImport } from './merge';
import { fillPrompt, variableNames } from './variables';

describe('填空', () => {
  it('同名只問一次，沒填的保留原樣', () => {
    const body = '{主角}站在{場景}，{主角}微笑';
    expect(variableNames(body)).toEqual(['主角', '場景']);
    expect(fillPrompt(body, { 主角: '小貓' })).toBe('小貓站在{場景}，小貓微笑');
  });
  it('特殊名稱與空大括號不出錯', () => {
    expect(fillPrompt('{constructor} {  } {}', {})).toBe('{constructor} {  } {}');
  });
});

describe('匯入合併', () => {
  const note = examples[0];
  it('較新的才覆蓋', () => {
    expect(shouldImport(undefined, note)).toBe(true);
    expect(shouldImport(note, note)).toBe(false);
    expect(shouldImport(note, { ...note, updatedAt: '2027-01-01T00:00:00.000Z' })).toBe(true);
  });
  it('誤刪的可以從備份救回', () => {
    expect(shouldImport({ ...note, deletedAt: '2027-01-01T00:00:00.000Z' }, note)).toBe(true);
  });
});

describe('備份檔', () => {
  it('匯出後讀得回來（含圖片）', async () => {
    const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/webp' });
    const text = await buildBackup([{ ...examples[0], imageId: 'i1' }], [{ id: 'i1', blob, mime: 'image/webp', width: 1, height: 1 }]);
    const { notes, images } = parseBackup(text);
    expect(notes[0].body).toBe(examples[0].body);
    expect(new Uint8Array(await images[0].blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]));
  });
  it('舊版備份的第一個標籤轉成「拍什麼」，新版原樣保留', async () => {
    const old = { ...examples[0], schemaVersion: 1, category: undefined, mode: undefined, tags: ['人像', '底片'] };
    const [upgraded] = parseBackup(await buildBackup([old as never], [])).notes;
    expect([upgraded.category, upgraded.tags]).toEqual(['人像', ['底片']]);
    const unsorted = { ...examples[0], category: undefined, tags: ['底片'] };
    const [kept] = parseBackup(await buildBackup([unsorted], [])).notes;
    expect([kept.category, kept.tags, kept.mode]).toEqual([undefined, ['底片'], 'new']);
  });
  it('拒絕不相干的檔案與危險連結', async () => {
    expect(() => parseBackup('{}')).toThrow();
    const text = await buildBackup([{ ...examples[0], sourceUrl: 'javascript:alert(1)' }], []);
    expect(parseBackup(text).notes[0].sourceUrl).toBeUndefined();
  });
});
