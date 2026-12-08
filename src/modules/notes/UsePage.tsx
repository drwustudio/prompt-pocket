import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { repository } from '../../core/repository';
import { noteTitle, TAG_EDIT, UNSORTED, type PromptNote } from '../../core/types';
import { fillPrompt, splitPrompt, variableNames } from '../../core/variables';
import { useMotion } from '../../ui/motion';
import { NoteImage } from '../../ui/NoteImage';
import { toast } from '../../ui/toast';

// 直接叫出 ChatGPT App；chatgpt.com 首頁不會跳 App，要用它指定的入口。沒安裝時 iPhone 到 App Store、Android 回網頁。
const CHATGPT = /Android/i.test(navigator.userAgent)
  ? 'intent://chatgpt.com/#Intent;scheme=https;package=com.openai.chatgpt;S.browser_fallback_url=https%3A%2F%2Fchatgpt.com%2F;end'
  : /iPhone|iPad|iPod/i.test(navigator.userAgent)
    ? 'https://chatgpt.com/open-app'
    : 'https://chatgpt.com/';

type Props = { id: string; initial?: PromptNote; onBack: () => void; onEdit: () => void; onMissing: () => void };

export function UsePage({ id, initial, onBack, onEdit, onMissing }: Props) {
  const [note, setNote] = useState(initial);
  const [values, setValues] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(0);
  const manual = useRef<HTMLTextAreaElement>(null);
  const [showManual, setShowManual] = useState(false);

  const root = useRef<HTMLElement>(null);

  // 相紙顯影：影像由過曝慢慢浮現，內容面板由下往上。
  useMotion(
    root,
    () => {
      gsap.fromTo(
        '.hero .develop',
        { filter: 'brightness(2.4) sepia(1) saturate(0.2) blur(10px)', scale: 1.12 },
        { filter: 'brightness(1) sepia(0) saturate(1) blur(0px)', scale: 1, duration: 1.3, ease: 'power2.out', clearProps: 'filter,transform' },
      );
      gsap.from('.panel', { y: 70, duration: 0.8, ease: 'expo.out', clearProps: 'transform' });
      gsap.from('.panel > *', { y: 18, autoAlpha: 0, duration: 0.6, stagger: 0.06, delay: 0.1, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    },
    [note?.id],
  );
  // 複製成功：閃光燈一下。
  useMotion(
    root,
    () => {
      if (!copied) return;
      gsap.fromTo('.flash', { autoAlpha: 0.9 }, { autoAlpha: 0, duration: 0.55, ease: 'power2.out' });
      gsap.fromTo('.check', { scale: 0.6 }, { scale: 1, duration: 0.5, ease: 'back.out(2.5)' });
    },
    [copied],
  );

  useEffect(() => {
    repository.get(id).then((found) => (found ? setNote(found) : onMissing()), onMissing);
  }, [id]);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(0), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    if (showManual) manual.current?.select();
  }, [showManual]);

  if (!note) return <main className="page"><p className="empty">讀取中…</p></main>;

  const names = variableNames(note.body);
  const result = fillPrompt(note.body, values);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result);
    } catch {
      setShowManual(true);
      toast('無法自動複製，請長按下方文字手動複製');
      return;
    }
    setShowManual(false);
    setCopied(Date.now());
    const blank = names.filter((n) => !values[n]?.trim());
    if (blank.length) toast(`已複製，但「${blank.join('、')}」還沒填`);
    repository.markUsed(note.id).catch(() => {});
  };

  return (
    <main className="use-page" ref={root}>
      <div className="flash" aria-hidden="true" />
      <div className="hero-wrap">
        <NoteImage note={note} className="hero" />
        <button type="button" className="round glass left" aria-label="返回" onClick={onBack}>‹</button>
        <button type="button" className="round glass right" onClick={onEdit}>編輯</button>
      </div>
      <div className="panel glass">
        <h1>{noteTitle(note)}</h1>
        <p className="meta">{note.tags.join(' · ') || UNSORTED}</p>
        {note.tags.includes(TAG_EDIT) && <p className="remind">這則要改照片：到 ChatGPT 後，先上傳你的照片，再貼上。</p>}
        <p className="prompt">
          {splitPrompt(note.body).map((s, i) =>
            s.variable ? (
              <mark key={i} className={values[s.variable]?.trim() ? 'filled' : ''}>
                {values[s.variable]?.trim() || s.text}
              </mark>
            ) : (
              <span key={i}>{s.text}</span>
            ),
          )}
        </p>
        {names.map((name) => (
          <label key={name} className="label">
            {name}
            <input className="field" value={values[name] ?? ''} onChange={(e) => setValues({ ...values, [name]: e.target.value })} />
          </label>
        ))}

        <button type="button" className={`btn primary ${copied ? 'done' : ''}`} onClick={copy}>
          {copied ? <span className="check">✓ 已複製</span> : '複製 prompt'}
        </button>
        {showManual && <textarea ref={manual} className="field area" readOnly aria-label="手動複製" value={result} />}
        <a className="btn glass" href={CHATGPT} target={CHATGPT.startsWith('intent:') ? undefined : '_blank'} rel="noopener noreferrer">
          開啟 ChatGPT
        </a>
        {note.sourceUrl && (
          <a className="source" href={note.sourceUrl} target="_blank" rel="noopener noreferrer">查看來源</a>
        )}
      </div>
    </main>
  );
}
