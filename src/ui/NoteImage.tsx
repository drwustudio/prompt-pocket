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

/** 有圖顯示圖；沒圖用依標籤決定顏色的漸層。 */
export function NoteImage({ note, className }: { note: PromptNote; className: string }) {
  const url = useImageUrl(note.imageId);
  const h = hue(note.tags[0] ?? note.id);
  return (
    <div
      className={className}
      style={{
        viewTransitionName: `img-${note.id.replace(/[^a-zA-Z0-9_-]/g, '')}`,
        background: `linear-gradient(160deg, hsl(${h} 45% 52%), hsl(${(h + 50) % 360} 45% 20%))`,
      }}
    >
      {url ? <img src={url} alt="" loading="lazy" /> : <span aria-hidden="true">{(note.tags[0] ?? '✦').slice(0, 1)}</span>}
    </div>
  );
}
