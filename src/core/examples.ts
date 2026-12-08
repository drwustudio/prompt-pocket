import type { NoteMode, PromptNote } from './types';

const make = (n: number, title: string, category: string, mode: NoteMode, body: string): PromptNote => ({
  id: `example-${n}`,
  schemaVersion: 2,
  title,
  body,
  category,
  mode,
  tags: [],
  isExample: true,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: `2026-01-01T00:00:0${4 - n}.000Z`,
});

export const examples: PromptNote[] = [
  make(1, '範例：底片感人像', '人像', 'new', '一張{主角}的半身照，背景是{場景}，35mm 底片質感，柔和逆光，淺景深，自然膚色'),
  make(2, '範例：商品棚拍', '商品', 'new', '{商品}的商業攝影，放在{檯面材質}上，側面柔光，乾淨背景，細節清晰，留白給文字'),
  make(3, '範例：手繪插畫頭貼', '頭貼', 'edit', '把照片裡的人畫成手繪插畫頭貼，保留五官特徵，{色調}色調，簡單線條，圓形構圖'),
];
