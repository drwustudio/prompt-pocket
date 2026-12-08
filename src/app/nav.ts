import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

const depth = (): number => history.state?.d ?? 0;
const path = () => location.hash.slice(1) || '/';
const notify = () => window.dispatchEvent(new Event('pp:nav'));

export function go(to: string) {
  history.pushState({ d: depth() + 1 }, '', `#${to}`);
  notify();
}

export function replace(to: string) {
  history.replaceState(history.state, '', `#${to}`);
  notify();
}

export function back(fallback = '/') {
  if (depth() > 0) history.back();
  else replace(fallback);
}

export function home() {
  if (depth() > 0) history.go(-depth());
  else replace('/');
}

/** 目前路徑；換頁時用瀏覽器內建的 View Transitions 做銜接（不支援就直接切換）。 */
export function usePath() {
  const [current, setCurrent] = useState(path);
  useEffect(() => {
    const update = () => {
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const apply = () => {
        flushSync(() => setCurrent(path()));
        window.scrollTo(0, 0);
      };
      if (!reduce && 'startViewTransition' in document) {
        // 轉場被打斷（例如旋轉螢幕）時畫面照常更新，不需要報錯。
        const transition = document.startViewTransition(apply);
        transition.ready.catch(() => {});
        transition.finished.catch(() => {});
      } else apply();
    };
    window.addEventListener('popstate', update);
    window.addEventListener('pp:nav', update);
    return () => {
      window.removeEventListener('popstate', update);
      window.removeEventListener('pp:nav', update);
    };
  }, []);
  return current;
}
