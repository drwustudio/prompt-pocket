import { useEffect, useState } from 'react';
import { repository } from '../core/repository';
import type { PromptNote } from '../core/types';

// 圖片 id 不會被覆寫，網址快取起來，換頁時圖片能立刻出現。
const urls = new Map<string, string>();

function useImageUrl(imageId?: string) {
  const [, setLoaded] = useState(0);
  useEffect(() => {
    if (!imageId || urls.has(imageId)) return;
    let alive = true;
    repository.getImage(imageId).then((image) => {
      if (!image) return;
      if (!urls.has(imageId)) urls.set(imageId, URL.createObjectURL(image.blob));
      if (alive) setLoaded((n) => n + 1);
    });
    return () => {
      alive = false;
    };
  }, [imageId]);
  return imageId ? urls.get(imageId) : undefined;
}

const hue = (text: string) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

type Props = { note: PromptNote; className: string; /** 換頁時與另一頁的同一張圖銜接。 */ shared?: boolean };

/** 有圖顯示圖；沒圖就把 prompt 文字當成一格底片。 */
export function NoteImage({ note, className, shared = true }: Props) {
  const url = useImageUrl(note.imageId);
  const h = hue(note.category ?? note.id);
  return (
    <div
      className={`shot ${className}${note.imageId ? '' : ' textonly'}`}
      aria-hidden="true"
      style={{
        viewTransitionName: shared ? `img-${note.id.replace(/[^a-zA-Z0-9_-]/g, '')}` : undefined,
        background: `radial-gradient(120% 90% at 20% 0%, hsl(${h} 55% 40%), hsl(${(h + 40) % 360} 45% 14%) 60%, #0b0a0c)`,
      }}
    >
      {url ? <img className="develop" src={url} alt="" loading="lazy" /> : !note.imageId && <span className="develop film-text">{note.body}</span>}
    </div>
  );
}
