import Dexie, { type EntityTable } from 'dexie';
import { examples } from './examples';
import { shouldImport } from './merge';
import { upgradeNote, type ImageAsset, type NoteRepository, type PromptNote } from './types';

const db = new Dexie('prompt-pocket') as Dexie & {
  notes: EntityTable<PromptNote, 'id'>;
  images: EntityTable<ImageAsset, 'id'>;
};
db.version(1).stores({ notes: 'id', images: 'id' });
db.version(2).stores({ notes: 'id', images: 'id' });
// 第 3 版：「拍什麼」「怎麼用」併進單一標籤。
db.version(3)
  .stores({ notes: 'id', images: 'id' })
  .upgrade((tx) =>
    tx
      .table('notes')
      .toCollection()
      .modify((note) => {
        const upgraded = upgradeNote(note);
        delete note.category;
        delete note.mode;
        Object.assign(note, upgraded);
      }),
  );
// 只在第一次建立資料庫時放範例，使用者刪掉就不會再出現。
db.on('populate', (tx) => {
  tx.table('notes').bulkAdd(examples);
});

const listeners = new Set<() => void>();
export function onDataChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
const changed = () => listeners.forEach((l) => l());

const now = () => new Date().toISOString();
const recency = (n: PromptNote) => n.lastUsedAt ?? n.updatedAt;

export const repository: NoteRepository = {
  async list() {
    const all = await db.notes.toArray();
    return all.filter((n) => !n.deletedAt).sort((a, b) => recency(b).localeCompare(recency(a)));
  },
  async get(id) {
    const note = await db.notes.get(id);
    return note?.deletedAt ? undefined : note;
  },
  getImage: (id) => db.images.get(id),
  async save(note, image) {
    await db.transaction('rw', db.notes, db.images, async () => {
      const previous = await db.notes.get(note.id);
      if (image) await db.images.put(image);
      if (previous?.imageId && previous.imageId !== note.imageId) await db.images.delete(previous.imageId);
      await db.notes.put({ ...note, updatedAt: now() });
    });
    changed();
  },
  async remove(id) {
    await db.notes.update(id, { deletedAt: now(), updatedAt: now() });
    changed();
  },
  async restore(id) {
    await db.notes.update(id, { deletedAt: undefined, updatedAt: now() });
    changed();
  },
  async markUsed(id) {
    await db.notes.update(id, { lastUsedAt: now() });
    changed();
  },
  async retag(change) {
    await db.transaction('rw', db.notes, async () => {
      for (const note of await db.notes.toArray()) {
        const tags = [...new Set(change(note.tags))];
        if (JSON.stringify(tags) !== JSON.stringify(note.tags)) await db.notes.update(note.id, { tags, updatedAt: now() });
      }
    });
    changed();
  },
  async dump() {
    const [notes, images] = await Promise.all([db.notes.toArray(), db.images.toArray()]);
    const alive = new Set(notes.filter((n) => !n.deletedAt).map((n) => n.imageId));
    return { notes, images: images.filter((i) => alive.has(i.id)) };
  },
  async merge(notes, images) {
    const byId = new Map(images.map((i) => [i.id, i]));
    let count = 0;
    await db.transaction('rw', db.notes, db.images, async () => {
      for (const note of notes) {
        if (!shouldImport(await db.notes.get(note.id), note)) continue;
        const image = note.imageId ? byId.get(note.imageId) : undefined;
        if (image) await db.images.put(image);
        await db.notes.put(note);
        count++;
      }
    });
    changed();
    return count;
  },
};
