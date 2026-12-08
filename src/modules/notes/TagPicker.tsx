// 可多選、可直接輸入新名稱的標籤下拉。
import { useEffect, useRef, useState } from 'react';
import { cleanTag } from '../../core/tags';

type Props = {
  options: string[];
  selected: string[];
  text: string;
  onText: (text: string) => void;
  onToggle: (tag: string) => void;
  onAdd: () => void;
};

export function TagPicker({ options, selected, text, onText, onToggle, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // iOS 點按鈕不會移動焦點，所以用「點到外面」判斷收合，而不是 blur。
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const name = cleanTag(text);
  const shown = name ? options.filter((t) => t.toLowerCase().includes(name.toLowerCase())) : options;
  const isNew = Boolean(name) && !options.includes(name);
  const confirm = () => {
    if (!name) return;
    if (isNew || !selected.includes(name)) onAdd();
    else onText('');
  };

  return (
    <div className="combo" ref={root}>
      {selected.length > 0 && (
        <div className="chips wrap">
          {selected.map((tag) => (
            <button type="button" key={tag} className="chip small on" aria-label={`移除 ${tag}`} onClick={() => onToggle(tag)}>
              {tag} ×
            </button>
          ))}
        </div>
      )}
      <div className="combo-box">
        <input
          className="field glass"
          aria-label="選擇或輸入標籤"
          placeholder="選擇或輸入標籤"
          maxLength={20}
          autoComplete="off"
          enterKeyHint="done"
          value={text}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onText(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
              e.preventDefault();
              confirm();
            }
          }}
        />
        {/* 只想挑選時按箭頭，不會叫出鍵盤 */}
        <button type="button" className="combo-toggle" aria-label="展開標籤" aria-expanded={open} onClick={() => setOpen(!open)} />
      </div>
      {open && (shown.length > 0 || isNew) && (
        <div className="menu glass" role="group" aria-label="標籤清單">
          {isNew && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onAdd}>
              ＋ 新增「{name}」
            </button>
          )}
          {shown.map((tag) => (
            <button type="button" key={tag} aria-pressed={selected.includes(tag)} onMouseDown={(e) => e.preventDefault()} onClick={() => onToggle(tag)}>
              {tag}
              <span aria-hidden="true">{selected.includes(tag) ? '✓' : ''}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
