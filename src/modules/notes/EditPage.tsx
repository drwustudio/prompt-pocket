import { useEffect, useState, type FormEvent } from 'react';
import { compressImage } from '../../core/image';
import { repository } from '../../core/repository';
import { BODY_LIMIT, isWebUrl, type ImageAsset, type PromptNote } from '../../core/types';
import { toast } from '../../ui/toast';

const PRESET_TAGS = ['人像', '商品', '插畫', '風景', '頭貼'];

type Props = { id?: string; onDone: () => void; onDeleted: () => void };

export function EditPage({ id, onDone, onDeleted }: Props) {
  const [original, setOriginal] = useState<PromptNote>();
  const [loading, setLoading] = useState(Boolean(id));
  const [form, setForm] = useState({ body: '', title: '', sourceUrl: '', tags: [] as string[], newTag: '' });
  const [knownTags, setKnownTags] = useState(PRESET_TAGS);
  const [image, setImage] = useState<ImageAsset>();
  const [imageRemoved, setImageRemoved] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<{ field: 'body' | 'sourceUrl' | 'save' | 'image'; text: string }>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    repository.list().then((all) => setKnownTags([...new Set([...PRESET_TAGS, ...all.flatMap((n) => n.tags)])]), () => {});
    if (!id) return;
    repository.get(id).then(async (note) => {
      if (!note) return onDone();
      setOriginal(note);
      setForm({ body: note.body, title: note.title, sourceUrl: note.sourceUrl ?? '', tags: note.tags, newTag: '' });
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
  const toggle = (tag: string) => set({ tags: form.tags.includes(tag) ? form.tags.filter((t) => t !== tag) : [...form.tags, tag] });

  const addTag = () => {
    const tag = form.newTag.trim();
    if (!tag) return;
    setKnownTags((tags) => [...new Set([...tags, tag])]);
    set({ newTag: '', tags: [...new Set([...form.tags, tag])] });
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
      return document.getElementById('sourceUrl')?.focus();
    }
    setBusy(true);
    const now = new Date().toISOString();
    const pending = form.newTag.trim();
    const isNewImage = image && image.id !== original?.imageId;
    try {
      await repository.save(
        {
          id: original?.id ?? crypto.randomUUID(),
          schemaVersion: 1,
          title: form.title.trim(),
          body,
          tags: pending ? [...new Set([...form.tags, pending])] : form.tags,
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
    toast('已存到這支手機');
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

        <label className="label" htmlFor="title">標題</label>
        <input id="title" className="field" maxLength={200} placeholder="不填會自動取前幾個字" value={form.title} onChange={(e) => set({ title: e.target.value })} />

        <span className="label">圖片（可不放，只存本機）</span>
        <label className="drop">
          {preview ? <img src={preview} alt="已選的圖片" /> : <span>＋ 從相簿選一張</span>}
          <input type="file" accept="image/*" className="visually-hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
        </label>
        {preview && (
          <button type="button" className="chip glass" onClick={() => { setImage(undefined); setImageRemoved(true); }}>移除圖片</button>
        )}
        {message('image')}

        <span className="label">標籤</span>
        <div className="chips wrap">
          {knownTags.map((tag) => (
            <button type="button" key={tag} className={`chip ${form.tags.includes(tag) ? 'on' : 'glass'}`} aria-pressed={form.tags.includes(tag)} onClick={() => toggle(tag)}>
              {tag}
            </button>
          ))}
        </div>
        <div className="inline">
          <input
            className="field"
            aria-label="自訂標籤"
            placeholder="自訂標籤"
            maxLength={20}
            value={form.newTag}
            onChange={(e) => set({ newTag: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                addTag();
              }
            }}
          />
          <button type="button" className="chip glass" onClick={addTag}>加入</button>
        </div>

        <label className="label" htmlFor="sourceUrl">來源連結</label>
        <input id="sourceUrl" className="field" type="url" inputMode="url" maxLength={500} placeholder="https://" value={form.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} />
        {message('sourceUrl')}

        {message('save')}
        <button type="submit" className="btn primary" disabled={busy}>{busy ? '儲存中…' : '儲存'}</button>
        {original && <button type="button" className="btn danger" onClick={remove}>刪除這筆</button>}
      </form>
    </main>
  );
}
