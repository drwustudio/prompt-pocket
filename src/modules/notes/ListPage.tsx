import gsap from 'gsap';
import { useEffect, useRef, useState, type UIEvent } from 'react';
import { getPref, setPref } from '../../core/prefs';
import { onDataChange, repository } from '../../core/repository';
import { MODE_LABEL, noteTitle, UNSORTED, type NoteMode, type PromptNote } from '../../core/types';
import { variableNames } from '../../core/variables';
import { motionOk, useMotion } from '../../ui/motion';
import { NoteImage } from '../../ui/NoteImage';

const DAY = 86_400_000;
const olderThan = (iso: string | null, days: number) => !iso || Date.now() - Date.parse(iso) > days * DAY;

// 進場動畫一次瀏覽只播一遍；返回清單時沿用上次資料與搜尋條件。
let cache: PromptNote[] | null = null;
let played = false;
let lastText = '';
let lastMode: NoteMode | '' = '';

const FILTERS: [NoteMode | '', string][] = [['', '全部'], ['edit', MODE_LABEL.edit], ['new', MODE_LABEL.new]];

/** 滑動底片時，畫格依速度微微傾斜再回正。 */
function lean(event: UIEvent<HTMLUListElement>) {
  const strip = event.currentTarget;
  const delta = strip.scrollLeft - Number(strip.dataset.x ?? 0);
  strip.dataset.x = String(strip.scrollLeft);
  if (!delta || !motionOk()) return;
  const frames = strip.children;
  gsap.set(frames, { skewX: gsap.utils.clamp(-5, 5, delta * -0.18) });
  // 只能覆蓋 skewX：用 overwrite: true 會連進場動畫一起取消，畫格就一直看不見。
  gsap.to(frames, { skewX: 0, duration: 0.6, ease: 'power3.out', overwrite: 'auto' });
}

export function ListPage({ onOpen, onNew, onSettings }: { onOpen: (id: string) => void; onNew: () => void; onSettings: () => void }) {
  const [notes, setNotes] = useState(cache);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState(lastText);
  const [mode, setMode] = useState(lastMode);
  const [snoozed, setSnoozed] = useState(() => !olderThan(getPref('reminderSnoozedAt'), 7));
  const [animate] = useState(() => !played);
  const root = useRef<HTMLElement>(null);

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
    lastText = query;
    lastMode = mode;
  }, [query, mode]);

  useMotion(
    root,
    () => {
      if (!animate || !notes) return;
      const clearProps = 'transform,opacity,visibility';
      gsap
        .timeline({ defaults: { ease: 'expo.out', clearProps } })
        .from('.head > *', { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.07 })
        .from('.roll', { y: 30, autoAlpha: 0, duration: 0.8, stagger: 0.12 }, '-=0.5')
        .from('.frame', { x: 90, autoAlpha: 0, duration: 0.9, stagger: 0.06 }, '<')
        .from('.shutter', { scale: 0.4, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.8)' }, '-=0.7');
    },
    [Boolean(notes)],
  );

  const all = notes ?? [];
  const text = query.trim().toLowerCase();
  const visible = all.filter(
    (n) => (!mode || n.mode === mode) && (!text || [n.title, n.body, n.category ?? '', ...n.tags].join('\n').toLowerCase().includes(text)),
  );
  const rolls = new Map<string, PromptNote[]>();
  for (const note of visible) {
    const name = note.category ?? UNSORTED;
    rolls.set(name, [...(rolls.get(name) ?? []), note]);
  }
  // 未分類排最前面，提醒整理。
  const sorted = [...rolls].sort(([a], [b]) => Number(b === UNSORTED) - Number(a === UNSORTED));
  const lastBackup = getPref('lastBackupAt');
  const remind = !snoozed && all.filter((n) => !n.isExample).length >= 5 && olderThan(lastBackup, 30);
  const cover = all.find((n) => n.imageId) ?? all[0];

  return (
    <main className="list-page" ref={root}>
      {cover && <NoteImage note={cover} className="ambient" shared={false} />}

      <header className="head">
        <div className="top">
          <h1>收藏庫</h1>
          <button type="button" className="chip glass" onClick={onSettings}>設定</button>
        </div>
        <p className="status">僅存於本機 · 上次備份：{lastBackup ? new Date(lastBackup).toLocaleDateString('zh-TW') : '尚未備份'}</p>
        <input className="field glass search" type="search" aria-label="搜尋筆記" placeholder="搜尋標題、內容、風格" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="seg glass" role="group" aria-label="怎麼用">
          {FILTERS.map(([value, label]) => (
            <button type="button" key={label} className={mode === value ? 'on' : ''} aria-pressed={mode === value} onClick={() => setMode(value)}>
              {label}
            </button>
          ))}
        </div>
      </header>

      {remind && (
        <div className="note-box glass inset">
          <p>很久沒備份了，匯出一份比較安心。</p>
          <div className="row-buttons">
            <button type="button" className="chip on" onClick={onSettings}>去備份</button>
            <button
              type="button"
              className="chip glass"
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

      {failed ? (
        <div className="empty">
          <p>讀不到筆記。如果是無痕模式，請改用一般模式開啟。</p>
          <button type="button" className="btn glass" onClick={load}>再試一次</button>
        </div>
      ) : !notes ? (
        <p className="empty">讀取中…</p>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>{all.length ? '沒有符合的筆記。' : '收藏庫還是空的，把看到的好 prompt 貼進來吧。'}</p>
          <button type="button" className="btn glass" onClick={all.length ? () => { setQuery(''); setMode(''); } : onNew}>
            {all.length ? '清除搜尋條件' : '貼上第一組'}
          </button>
        </div>
      ) : (
        sorted.map(([tag, list]) => (
          <section className="roll" key={tag}>
            <h2>
              {tag}
              <span>{String(list.length).padStart(2, '0')} 張</span>
            </h2>
            <div className="film">
              <ul className="strip" onScroll={lean}>
                {list.map((note) => {
                  const blanks = variableNames(note.body).length;
                  return (
                    <li className="frame" key={note.id}>
                      <button type="button" onClick={() => onOpen(note.id)}>
                        <NoteImage note={note} className="neg" />
                        {note.mode && <span className="badge glass">{MODE_LABEL[note.mode]}</span>}
                        <span className="caption glass">
                          <strong>{noteTitle(note)}</strong>
                          <small>{blanks ? `${blanks} 個填空` : '直接複製'}</small>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        ))
      )}

      <div className="dock">
        <button type="button" className="shutter" onClick={onNew} aria-label="新增筆記">
          <span />
        </button>
        <small>新增</small>
      </div>
    </main>
  );
}

/** 讓使用頁在換頁瞬間就有資料，圖片才能從清單銜接過去。 */
export const cachedNote = (id: string) => cache?.find((n) => n.id === id);
