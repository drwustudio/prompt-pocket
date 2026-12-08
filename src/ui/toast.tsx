import { useEffect, useState } from 'react';

type Toast = { message: string; action?: { label: string; run: () => void } };

let show: (toast: Toast) => void = () => {};
export const toast = (message: string, action?: Toast['action']) => show({ message, action });

export function ToastHost() {
  const [current, setCurrent] = useState<(Toast & { key: number }) | null>(null);
  useEffect(() => {
    show = (t) => setCurrent({ ...t, key: Date.now() });
  }, []);
  useEffect(() => {
    if (!current) return;
    const timer = setTimeout(() => setCurrent(null), current.action ? 6000 : 3500);
    return () => clearTimeout(timer);
  }, [current]);
  return (
    <div className="toast-area" role="status" aria-live="polite">
      {current && (
        <div className="toast" key={current.key}>
          <span>{current.message}</span>
          {current.action && (
            <button
              type="button"
              onClick={() => {
                current.action!.run();
                setCurrent(null);
              }}
            >
              {current.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
