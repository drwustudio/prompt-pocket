import { useEffect, useState, type FormEvent } from 'react';
import { compressImage } from '../../core/image';
import { repository } from '../../core/repository';
import { addTags, cleanTag, orderedTags } from '../../core/tags';
import { BODY_LIMIT, isWebUrl, type ImageAsset, type PromptNote } from '../../core/types';
import { toast } from '../../ui/toast';

type Props = { id?: string; onDone: () => void; onDeleted: () => void; onTags: () => void };

export function EditPage({ id, onDone, onDeleted, onTags }: Props) {
  const [original, setOriginal] = useState<PromptNote>();
  const [loading, setLoading] = useState(Boolean(id));
  const [form, setForm] = useState({ body: '', title: '', sourceUrl: '' });
  const [tags, setTags] = useState<string[]>([]);
  const [known, setKnown] = useState(() => orderedTags([]));
  const [adding, setAdding] = useState(false);
  const [newTag, setNewTag] = useState('');
  const [more, setMore] = useState(false);
  const [image, setImage] = useState<ImageAsset>();
  const [imageRemoved, setImageRemoved] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [error, setError] = useState<{ field: 'body' | 'sourceUrl' | 'save' | 'image'; text: string }>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    repository.list().then((all) => setKnown(orderedTags(all.flatMap((n) => n.tags))), () => {});
    if (!id) return;
    repository.get(id).then(async (note) => {
      if (!note) return onDone();
      setOriginal(note);
      setForm({ body: note.body, title: note.title, sourceUrl: note.sourceUrl ?? '' });
      setTags(note.tags);
      setMore(Boolean(note.title || note.sourceUrl));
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
  const toggle = (tag: string) => setTags((list) => (list.includes(tag) ? list.filter((t) => t !== tag) : [...list, tag]));

  const addTag = () => {
    const name = cleanTag(newTag);
    if (!name) return;
    setKnown((list) => [...new Set([...list, name])]);
    setTags((list) => [...new Set([...list, name])]);
    setNewTag('');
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
    const pending = cleanTag(newTag);
    const finalTags = [...new Set(pending ? [...tags, pending] : tags)];
    const isNewImage = image && image.id !== original?.imageId;
    try {
      await repository.save(
        {
          id: original?.id ?? crypto.randomUUID(),
          schemaVersion: 3,
          title: form.title.trim(),
          body,
          tags: finalTags,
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
    addTags(finalTags);
    navigator.storage?.persist?.().catch(() => {});
    toast('已存到收藏庫');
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
        <h1>{id ? '編輯' : '新增'}</h1>
        <button type="button" className="chip glass" onClick={onDone}>取消</button>
      </header>
      <form onSubmit={submit} noValidate>
        <div className="chips wrap" role="group" aria-label="標籤">
          {known.map((tag) => (
            <button type="button" key={tag} className={`chip ${tags.includes(tag) ? 'on' : 'glass'}`} aria-pressed={tags.includes(tag)} onClick={() => toggle(tag)}>
              {tag}
            </button>
          ))}
          <button type="button" className="chip glass" aria-expanded={adding} onClick={() => setAdding(!adding)}>＋ 新標籤</button>
          <button type="button" className="chip glass" onClick={onTags}>管理</button>
        </div>
        {adding && (
          <div className="inline">
            <input
              className="field glass"
              aria-label="新標籤名稱"
              placeholder="標籤名稱"
              maxLength={20}
              autoFocus
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <button type="button" className="chip glass" onClick={addTag}>加入</button>
          </div>
        )}

        <div className="label-row">
          <label className="label" htmlFor="body">prompt</label>
          <button type="button" className="chip glass small" onClick={paste}>貼上</button>
        </div>
        <textarea
          id="body"
          className="field glass area"
          maxLength={BODY_LIMIT}
          placeholder="用 {名稱} 可以做出填空欄位"
          value={form.body}
          onChange={(e) => set({ body: e.target.value })}
        />
        {message('body')}

        <span className="label">成品圖</span>
        <label className="drop glass">
          {preview ? <img src={preview} alt="已選的圖片" /> : <span>＋</span>}
          <input type="file" accept="image/*" className="visually-hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
        </label>
        {preview && (
          <button
            type="button"
            className="chip glass"
            onClick={() => {
              setImage(undefined);
              setImageRemoved(true);
            }}
          >
            移除圖片
          </button>
        )}
        {message('image')}

        <details className="item glass" open={more} onToggle={(e) => setMore(e.currentTarget.open)}>
          <summary>更多</summary>
          <label className="label" htmlFor="title">標題</label>
          <input id="title" className="field glass" maxLength={200} placeholder="不填會取前幾個字" value={form.title} onChange={(e) => set({ title: e.target.value })} />
          <label className="label" htmlFor="sourceUrl">來源連結</label>
          <input id="sourceUrl" className="field glass" type="url" inputMode="url" maxLength={500} placeholder="https://" value={form.sourceUrl} onChange={(e) => set({ sourceUrl: e.target.value })} />
          {message('sourceUrl')}
        </details>

        {message('save')}
        <button type="submit" className="btn primary" disabled={busy}>{busy ? '儲存中…' : '儲存'}</button>
        {original && <button type="button" className="btn danger" onClick={remove}>刪除這筆</button>}
      </form>
    </main>
  );
}
