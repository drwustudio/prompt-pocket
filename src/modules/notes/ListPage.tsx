import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { getPref, setPref } from '../../core/prefs';
import { onDataChange, repository } from '../../core/repository';
import { orderedTags } from '../../core/tags';
import { noteTitle, UNSORTED, type PromptNote } from '../../core/types';
import { Icon } from '../../ui/Icon';
import { useMotion } from '../../ui/motion';
import { NoteImage } from '../../ui/NoteImage';
import { toast } from '../../ui/toast';
import { importBackup, isStandalone } from '../backup/transfer';

const DAY = 86_400_000;
const olderThan = (iso: string | null, days: number) => !iso || Date.now() - Date.parse(iso) > days * DAY;

type View = 'list' | 'grid';

// 進場動畫一次瀏覽只播一遍；返回清單時沿用上次資料與篩選條件。
let cache: PromptNote[] | null = null;
let played = false;
let lastText = '';
let lastTag = '';

const hasTag = (note: PromptNote, tag: string) => (tag === UNSORTED ? note.tags.length === 0 : note.tags.includes(tag));

function Tags({ note }: { note: PromptNote }) {
  return note.tags.length ? (
    <span className="pills">
      {note.tags.map((tag) => (
        <span className="pill" key={tag}>{tag}</span>
      ))}
    </span>
  ) : null;
}

export function ListPage({ onOpen, onNew, onSettings }: { onOpen: (id: string) => void; onNew: () => void; onSettings: () => void }) {
  const [notes, setNotes] = useState(cache);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState(lastText);
  const [tag, setTag] = useState(lastTag);
  const [view, setView] = useState<View>(() => (getPref('view') === 'grid' ? 'grid' : 'list'));
  const [grouped, setGrouped] = useState(() => getPref('grouped') === '1');
  const [snoozed, setSnoozed] = useState(() => !olderThan(getPref('reminderSnoozedAt'), 7));
  const [animate] = useState(() => !played);
  const [moveSkipped, setMoveSkipped] = useState(() => getPref('moveDismissed') === '1');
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
    lastTag = tag;
  }, [query, tag]);

  useMotion(
    root,
    () => {
      if (!animate || !notes) return;
      const clearProps = 'transform,opacity,visibility';
      gsap
        .timeline({ defaults: { ease: 'expo.out', clearProps } })
        .from('.head > *', { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.07 })
        .from('.row, .tile', { y: 30, autoAlpha: 0, duration: 0.8, stagger: 0.05 }, '-=0.4')
        .from('.fab', { scale: 0.7, autoAlpha: 0, duration: 0.6, ease: 'back.out(1.8)' }, '-=0.6');
    },
    [Boolean(notes)],
  );

  const all = notes ?? [];
  const text = query.trim().toLowerCase();
  // 有筆記在用的標籤才列出；沒有標籤的筆記歸「未分類」。
  const used = new Set(all.flatMap((n) => n.tags));
  const chips = [...(all.some((n) => n.tags.length === 0) ? [UNSORTED] : []), ...orderedTags([...used]).filter((t) => used.has(t))];
  // 選中的標籤被改名或刪掉時，退回「全部」。
  const active = chips.includes(tag) ? tag : '';
  const visible = all.filter((n) => (!active || hasTag(n, active)) && (!text || [n.title, n.body, ...n.tags].join('\n').toLowerCase().includes(text)));
  const sections = grouped
    ? chips.filter((t) => !active || t === active).map((t) => [t, visible.filter((n) => hasTag(n, t))] as const).filter(([, list]) => list.length)
    : [];

  const lastBackup = getPref('lastBackupAt');
  const remind = !snoozed && all.filter((n) => !n.isExample).length >= 5 && olderThan(lastBackup, 30);

  // 主畫面版第一次打開是空的，容易以為資料不見了。
  const offerImport = Boolean(notes) && !moveSkipped && isStandalone() && all.every((n) => n.isExample);
  const importHere = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      toast(await importBackup(file));
    } catch (error) {
      toast((error as Error).message);
    }
  };

  const chooseView = (next: View) => {
    setView(next);
    setPref('view', next);
  };
  const toggleGrouped = (on: boolean) => {
    setGrouped(on);
    setPref('grouped', on ? '1' : '0');
  };

  const items = (list: PromptNote[]) =>
    view === 'grid' ? (
      <div className="tiles">
        {list.map((note) => (
          <button type="button" className="tile" key={note.id} onClick={() => onOpen(note.id)} aria-label={noteTitle(note)}>
            <NoteImage note={note} className="cover" />
            {note.tags.length > 0 && (
              <span className="caption glass">
                <Tags note={note} />
              </span>
            )}
          </button>
        ))}
      </div>
    ) : (
      <div className="rows">
        {list.map((note) => (
          <button type="button" className="row glass" key={note.id} onClick={() => onOpen(note.id)}>
            <NoteImage note={note} className="thumb" />
            <span className="row-text">
              <strong>{noteTitle(note)}</strong>
              <Tags note={note} />
            </span>
          </button>
        ))}
      </div>
    );

  return (
    <main className="list-page" ref={root}>
      <header className="head">
        <div className="top">
          <h1>收藏庫</h1>
          <button type="button" className={`icon-btn ${grouped ? 'on' : 'glass'}`} aria-label="依標籤分區" title="依標籤分區" aria-pressed={grouped} onClick={() => toggleGrouped(!grouped)}>
            <Icon name="group" />
          </button>
          <div className="seg glass" role="group" aria-label="顯示方式">
            {([['list', '清單'], ['grid', '圖像']] as const).map(([value, label]) => (
              <button type="button" key={value} className={view === value ? 'on' : ''} aria-label={label} title={label} aria-pressed={view === value} onClick={() => chooseView(value)}>
                <Icon name={value} />
              </button>
            ))}
          </div>
          <button type="button" className="icon-btn glass" aria-label="設定" title="設定" onClick={onSettings}>
            <Icon name="settings" />
          </button>
        </div>
        <div className="find">
          <label className="picker glass">
            <select aria-label="標籤" value={active} onChange={(e) => setTag(e.target.value)}>
              {['', ...chips].map((name) => (
                <option key={name} value={name}>{name || '全部'}</option>
              ))}
            </select>
          </label>
          <input className="field glass search" type="search" aria-label="搜尋筆記" placeholder="搜尋" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </header>

      {offerImport && (
        <div className="note-box glass inset">
          <p>在瀏覽器存過資料？匯入備份就回來了。</p>
          <div className="row-buttons">
            <label className="chip on file-chip">
              匯入備份
              <input type="file" accept=".json,application/json" className="visually-hidden" onChange={(e) => importHere(e.target)} />
            </label>
            <button
              type="button"
              className="chip glass"
              onClick={() => {
                setPref('moveDismissed', '1');
                setMoveSkipped(true);
              }}
            >
              不用
            </button>
          </div>
        </div>
      )}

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
          <p>{all.length ? '沒有符合的筆記。' : '收藏庫還是空的。'}</p>
          <button
            type="button"
            className="btn glass"
            onClick={
              all.length
                ? () => {
                    setQuery('');
                    setTag('');
                  }
                : onNew
            }
          >
            {all.length ? '清除條件' : '新增第一則'}
          </button>
        </div>
      ) : grouped ? (
        sections.map(([name, list]) => (
          <section className="group" key={name}>
            <h2>{name}</h2>
            {items(list)}
          </section>
        ))
      ) : (
        items(visible)
      )}

      <button type="button" className="fab" onClick={onNew}>
        <span aria-hidden="true">＋</span> 新增
      </button>
    </main>
  );
}

/** 讓使用頁在換頁瞬間就有資料，圖片才能從清單銜接過去。 */
export const cachedNote = (id: string) => cache?.find((n) => n.id === id);
