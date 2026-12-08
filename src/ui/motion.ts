import gsap from 'gsap';
import { useLayoutEffect, type RefObject } from 'react';

export const motionOk = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 在畫面出現前套用 GSAP 動畫；系統開啟「減少動態」時完全不執行。 */
export function useMotion(scope: RefObject<Element | null>, setup: () => void, deps: unknown[]) {
  useLayoutEffect(() => {
    if (!scope.current || !motionOk()) return;
    const context = gsap.context(setup, scope.current);
    return () => context.revert();
  }, deps);
}
