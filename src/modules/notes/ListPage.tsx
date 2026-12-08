import { useEffect, useState } from 'react';
import { getPref, setPref } from '../../core/prefs';
import { onDataChange, repository } from '../../core/repository';
import { noteTitle, type PromptNote } from '../../core/types';
import { variableNames } from '../../core/variables';
import { NoteImage } from '../../ui/NoteImage';

const DAY = 86_400_000;
const olderThan = (iso: string | null, days: number) => !iso || Date.now() - Date.parse(iso) > days * DAY;

// 進場動畫一次瀏覽只播一遍；返回清單時沿用上次資料與搜尋條件。
let cache: PromptNote[] | null = null;
let played = false;
let lastFilter = { text: '', tag: '' };

export function ListPage({ onOpen, onNew, onSettings }: { onOpen: (id: string) => void; onNew: () => void; onSettings: () => void }) {
  const [notes, setNotes] = useState(cache);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState(lastFilter);
  const [snoozed, setSnoozed] = useState(() => !olderThan(getPref('reminderSnoozedAt'), 7));
  const [animate] = useState(() => !played);

  const load = () =>
    repository.list().then(
      (list) => {
        cache = list;
        setNotes(list);
        setFailed(false);
      },
      () => setFailed(true),
    );
  useEffect(() => {
    load();
    return onDataChange(load);
  }, []);
  useEffect(() => {
    if (notes) played = true;
  }, [notes]);
  useEffect(() => {
    lastFilter = filter;
  }, [filter]);

  const all = notes ?? [];
  const tags = [...new Set(all.flatMap((n) => n.tags))];
  const activeTag = tags.includes(filter.tag) ? filter.tag : '';
  const text = filter.text.trim().toLowerCase();
  const visible = all.filter(
    (n) => (!activeTag || n.tags.includes(activeTag)) && (!text || [n.title, n.body, ...n.tags].join('\n').toLowerCase().includes(text)),
  );
  const lastBackup = getPref('lastBackupAt');
  const remind = !snoozed && all.filter((n) => !n.isExample).length >= 5 && olderThan(lastBackup, 30);

  return (
    <main className="page list-page">
      <header className="top">
        <h1>我的筆記</h1>
        <button type="button" className="chip" onClick={onSettings}>
          設定
        </button>
      </header>
      <p className="status">🔒 僅存於本機・上次備份：{lastBackup ? new Date(lastBackup).toLocaleDateString('zh-TW') : '尚未備份'}</p>

      {remind && (
        <div className="note-box">
          <p>很久沒備份了，匯出一份比較安心。</p>
          <div className="row-buttons">
            <button type="button" className="chip on" onClick={onSettings}>
              去備份
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => {
                setPref('reminderSnoozedAt', new Date().toISOString());
                setSnoozed(true);
              }}
            >
              7 天後再說
            </button>
          </div>
        </div>
      )}

      <input
        className="field"
        type="search"
        aria-label="搜尋筆記"
        placeholder="搜尋標題、內容、標籤"
        value={filter.text}
        onChange={(e) => setFilter({ ...filter, text: e.target.value })}
      />
      {tags.length > 0 && (
        <div className="chips scroll">
          {['', ...tags].map((tag) => (
            <button
              type="button"
              key={tag}
              className={`chip ${activeTag === tag ? 'on' : ''}`}
              aria-pressed={activeTag === tag}
              onClick={() => setFilter({ ...filter, tag })}
            >
              {tag || '全部'}
            </button>
          ))}
        </div>
      )}

      {failed ? (
        <div className="empty">
          <p>讀不到筆記。如果是無痕模式，請改用一般模式開啟。</p>
          <button type="button" className="btn ghost" onClick={load}>
            再試一次
          </button>
        </div>
      ) : !notes ? (
        <p className="empty">讀取中…</p>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>{all.length ? '沒有符合的筆記。' : '還沒有筆記，把看到的好 prompt 貼進來吧。'}</p>
          <button type="button" className="btn ghost" onClick={all.length ? () => setFilter({ text: '', tag: '' }) : onNew}>
            {all.length ? '清除搜尋條件' : '貼上第一組'}
          </button>
        </div>
      ) : (
        <ul className={animate ? 'cards enter' : 'cards'}>
          {visible.map((note, i) => {
            const blanks = variableNames(note.body).length;
            return (
              <li key={note.id} style={{ animationDelay: `${Math.min(i, 8) * 55}ms` }}>
                <button type="button" className="card" onClick={() => onOpen(note.id)}>
                  <NoteImage note={note} className="thumb" />
                  <span className="card-text">
                    <strong>{noteTitle(note)}</strong>
                    <small>
                      {note.tags.join('、') || '未分類'}・{blanks ? `${blanks} 個填空` : '直接複製'}
                    </small>
                  </span>
                  <span className="use">使用</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <button type="button" className="fab" onClick={onNew}>
        ＋ 新增
      </button>
    </main>
  );
}

/** 讓使用頁在換頁瞬間就有資料，圖片才能從清單銜接過去。 */
export const cachedNote = (id: string) => cache?.find((n) => n.id === id);
