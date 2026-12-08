import { useEffect, useState } from 'react';
import { onDataChange, repository } from '../../core/repository';
import { cleanTag, orderedTags, registry, saveRegistry } from '../../core/tags';
import { toast } from '../../ui/toast';

/** 標籤管理：新增、改名、刪除。刪除只會從筆記上拿掉標籤，筆記本身不會被刪。 */
export function TagsPage({ onBack }: { onBack: () => void }) {
  const [counts, setCounts] = useState<Map<string, number>>(new Map());
  const [list, setList] = useState(() => orderedTags([]));
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string>();
  const [draft, setDraft] = useState('');
  const [deleting, setDeleting] = useState<string>();

  const load = () =>
    repository.list().then((notes) => {
      const next = new Map<string, number>();
      for (const note of notes) for (const tag of note.tags) next.set(tag, (next.get(tag) ?? 0) + 1);
      setCounts(next);
      setList(orderedTags([...next.keys()]));
    }, () => {});
  useEffect(() => {
    load();
    return onDataChange(load);
  }, []);

  const update = (next: string[]) => {
    saveRegistry(next);
    setList(orderedTags([...counts.keys()]));
  };

  const add = () => {
    const tag = cleanTag(name);
    if (!tag) return;
    if (list.includes(tag)) return toast('已經有這個標籤');
    update([...registry(), tag]);
    setList((l) => [...l, tag]);
    setName('');
  };

  const rename = async (from: string) => {
    const to = cleanTag(draft);
    setEditing(undefined);
    if (!to || to === from) return;
    await repository.retag((tags) => tags.map((t) => (t === from ? to : t)));
    saveRegistry([...new Set(registry().map((t) => (t === from ? to : t)))]);
    await load();
    toast(list.includes(to) ? `已合併到「${to}」` : '已改名');
  };

  const remove = async (tag: string) => {
    setDeleting(undefined);
    await repository.retag((tags) => tags.filter((t) => t !== tag));
    saveRegistry(registry().filter((t) => t !== tag));
    await load();
    toast('已刪除標籤');
  };

  return (
    <main className="page">
      <header className="top">
        <h1>標籤</h1>
        <button type="button" className="chip glass" onClick={onBack}>返回</button>
      </header>

      <div className="inline">
        <input
          className="field glass"
          aria-label="新標籤名稱"
          placeholder="新標籤"
          maxLength={20}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" className="chip glass" onClick={add}>加入</button>
      </div>

      <ul className="tag-list">
        {list.map((tag) => (
          <li className="tag-row glass" key={tag}>
            {editing === tag ? (
              <>
                <input className="field glass" aria-label="標籤名稱" maxLength={20} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} />
                <button type="button" className="chip on" onClick={() => rename(tag)}>儲存</button>
                <button type="button" className="chip glass" onClick={() => setEditing(undefined)}>取消</button>
              </>
            ) : deleting === tag ? (
              <>
                <span className="tag-name">{counts.get(tag) ? `從 ${counts.get(tag)} 則移除「${tag}」？` : `刪除「${tag}」？`}</span>
                <button type="button" className="chip danger-chip" onClick={() => remove(tag)}>刪除</button>
                <button type="button" className="chip glass" onClick={() => setDeleting(undefined)}>取消</button>
              </>
            ) : (
              <>
                <span className="tag-name">{tag}</span>
                <small>{counts.get(tag) ?? 0}</small>
                <button type="button" className="chip glass" onClick={() => { setEditing(tag); setDraft(tag); }}>改名</button>
                <button type="button" className="chip glass" onClick={() => setDeleting(tag)}>刪除</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}
