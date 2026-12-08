import { useEffect, useState, type FormEvent } from 'react';
import { compressImage } from '../../core/image';
import { repository } from '../../core/repository';
import { BODY_LIMIT, isWebUrl, MODE_LABEL, type ImageAsset, type NoteMode, type PromptNote } from '../../core/types';
import { toast } from '../../ui/toast';

const PRESETS = ['人像', '商品', '風景', '插畫', '頭貼'];
const MODE_HINT: Record<NoteMode, string> = { edit: '要上傳自己的照片', new: '貼上就能用' };
const splitTags = (value: string) => [...new Set(value.split(/[\s,，、]+/).filter(Boolean).map((t) => t.slice(0, 20)))];
const EMPTY = { body: '', title: '', sourceUrl: '', styles: '', mode: undefined as NoteMode | undefined, category: undefined as string | undefined, newCategory: '' };

type Props = { id?: string; onDone: () => void; onDeleted: () => void };

export function EditPage({ id, onDone, onDeleted }: Props) {
  const [original, setOriginal] = useState<PromptNote>();
  const [loading, setLoading] = useState(Boolean(id));
  const [form, setForm] = useState(EMPTY);
  const [categories, setCategories] = useState(PRESETS);
  const [more, setMore] = useState(false);
  const [image, setImage] = useState<ImageAsset>();
  const [imageRemoved, setImageRemoved] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<{ field: 'body' | 'sourceUrl' | 'save' | 'image'; text: string }>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    repository.list().then((all) => setCategories([...new Set([...PRESETS, ...all.flatMap((n) => n.category ?? [])])]), () => {});
    if (!id) return;
    repository.get(id).then(async (note) => {
      if (!note) return onDone();
      setOriginal(note);
      setForm({ ...EMPTY, body: note.body, title: note.title, sourceUrl: note.sourceUrl ?? '', styles: note.tags.join('、'), mode: note.mode, category: note.category });
      setMore(Boolean(note.title || note.sourceUrl || note.tags.length));
      if (note.imageId) setImage(await repository.getImage(note.imageId));
      setLoading(false);
    });
  }, [id]);

  useEffect(() => {
    if (!image) return setPreview(undefined);
    const url = URL.createObjectURL(image.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const set = (patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setError((e) => (e && e.field !== 'save' && e.field !== 'image' && e.field in patch ? undefined : e));
  };
  const addCategory = () => {
    const name = form.newCategory.trim();
    if (!name) return;
    setCategories((list) => [...new Set([...list, name])]);
    set({ newCategory: '', category: name });
  };

  const paste = async () => {
    try {
      const text = (await navigator.clipboard.readText()).slice(0, BODY_LIMIT);
      if (!text) return toast('剪貼簿裡沒有文字');
      set({ body: form.body ? `${form.body}\n${text}`.slice(0, BODY_LIMIT) : text });
    } catch {
      toast('瀏覽器不允許讀取剪貼簿，請長按輸入框貼上');
    }
  };

  const pickImage = async (file?: File) => {
    if (!file) return;
    setError(undefined);
    try {
      setImage(await compressImage(file));
      setImageRemoved(false);
    } catch {
      setError({ field: 'image', text: '這張圖讀不了，換一張 JPG 或 PNG 試試' });
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const body = form.body.trim();
    const sourceUrl = form.sourceUrl.trim();
    if (!body) {
      setError({ field: 'body', text: '請貼上或輸入 prompt' });
      return document.getElementById('body')?.focus();
    }
    if (sourceUrl && !isWebUrl(sourceUrl)) {
      setError({ field: 'sourceUrl', text: '連結要用 http:// 或 https:// 開頭' });
      setMore(true);
      return void requestAnimationFrame(() => document.getElementById('sourceUrl')?.focus());
    }
    setBusy(true);
    const now = new Date().toISOString();
    const isNewImage = image && image.id !== original?.imageId;
    try {
      await repository.save(
        {
          id: original?.id ?? crypto.randomUUID(),
          schemaVersion: 2,
          title: form.title.trim(),
          body,
          mode: form.mode,
          category: form.newCategory.trim() || form.category,
          tags: splitTags(form.styles),
          sourceUrl: sourceUrl || undefined,
          imageId: imageRemoved ? undefined : (image?.id ?? original?.imageId),
          isExample: false,
          lastUsedAt: original?.lastUsedAt,
          createdAt: original?.createdAt ?? now,
          updatedAt: now,
        },
        isNewImage ? image : undefined,
      );
    } catch {
      setBusy(false);
      return setError({ field: 'save', text: '儲存失敗，可能是手機空間不足。試著移除圖片再存。' });
    }
    navigator.storage?.persist?.().catch(() => {});
    toast('已存到收藏庫（只在這支手機）');
    onDone();
  };

  const remove = async () => {
    const note = original!;
    await repository.remove(note.id);
    toast('已刪除', { label: '復原', run: () => repository.restore(note.id) });
    onDeleted();
  };

  if (loading) return <main className="page"><p className="empty">讀取中…</p></main>;

  const message = (field: string) => error?.field === field && <span className="error" role="alert">{error.text}</span>;

  return (
    <main className="page">
      <header className="top">
        <h1>{id ? '編輯' : '新增 prompt'}</h1>
        <button type="button" className="chip glass" onClick={onDone}>取消</button>
      </header>
      <form onSubmit={submit} noValidate>
        <button type="button" className="btn glass" onClick={paste}>📋 從剪貼簿貼上</button>

        <label className="label" htmlFor="body">prompt（必填）</label>
        <textarea
          id="body"
          className="field area"
          maxLength={BODY_LIMIT}
          placeholder="用 {名稱} 可以做出填空欄位，例如 {主角}"
          value={form.body}
          onChange={(e) => set({ body: e.target.value })}
        />
        {message('body')}

        <span className="label">範例圖（可不放，只存本機）</span>
        <label className="drop">
          {preview ? <img src={preview} alt="已選的圖片" /> : <span>＋ 從相簿選一張</span>}
          <input type="file" accept="image/*" className="visually-hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
        </label>
        {preview && (
          <button type="button" className="chip glass" onClick={() => { setImage(undefined); setImageRemoved(true); }}>移除圖片</button>
        )}
        {message('image')}

        <span className="label">怎麼用（可不選）</span>
        <div className="modes">
          {(['edit', 'new'] as const).map((mode) => (
            <button type="button" key={mode} className={`chip ${form.mode === mode ? 'on' : 'glass'}`} aria-pressed={form.mode === mode} onClick={() => set({ mode: form.mode === mode ? undefined : mode })}>
              {MODE_LABEL[mode]}
              <small>{MODE_HINT[mode]}</small>
            </button>
          ))}
        </div>

        <span className="label">拍什麼（不選就放「未分類」）</span>
        <div className="chips wrap">
          {categories.map((name) => (
            <button type="button" key={name} className={`chip ${form.category === name ? 'on' : 'glass'}`} aria-pressed={form.category === name} onClick={() => set({ category: form.category === name ? undefined : name, newCategory: '' })}>
              {name}
            </button>
          ))}
        </div>
        <div className="inline">
          <input
            className="field"
            aria-label="自訂分類"
            placeholder="自訂分類"
            maxLength={20}
            value={form.newCategory}
            onChange={(e) => set({ newCategory: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addCategory();
              }
            }}
          />
          <button type="button" className="chip glass" onClick={addCategory}>加入</button>
        </div>

        <details className="item glass" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
          <summary>更多：標題、風格、來源</summary>
          <label className="label" htmlFor="title">標題</label>
          <input id="title" className="field" maxLength={200} placeholder="不填會自動取前幾個字" value={form.title} onChange={(e) => set({ title: e.target.value })} />
          <label className="label" htmlFor="styles">風格（用空格或頓號分開）</label>
          <input id="styles" className="field" maxLength={200} placeholder="底片、日系、電影感" value={form.styles} onChange={(e) => set({ styles: e.target.value })} />
          <label className="label" htmlFor="sourceUrl">來源連結</label>
          <input id="sourceUrl" className="field" type="url" inputMode="url" maxLength={500} placeholder="https://" value={form.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} />
          {message('sourceUrl')}
        </details>

        {message('save')}
        <button type="submit" className="btn primary" disabled={busy}>{busy ? '儲存中…' : '存到收藏庫'}</button>
        {original && <button type="button" className="btn danger" onClick={remove}>刪除這筆</button>}
      </form>
    </main>
  );
}
