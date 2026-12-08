import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';
import { getPref, setPref } from '../core/prefs';
import { applyUpdate, findUpdate } from '../core/update';
import { isStandalone } from '../modules/backup/transfer';
import { EditPage } from '../modules/notes/EditPage';
import { cachedNote, ListPage } from '../modules/notes/ListPage';
import { UsePage } from '../modules/notes/UsePage';
import { useMotion } from '../ui/motion';
import { ToastHost, toast } from '../ui/toast';
import { back, go, home, replace, usePath } from './nav';
import { SettingsPage } from './SettingsPage';
import { TagsPage } from '../modules/notes/TagsPage';

// Threads 內建瀏覽器的識別字串是 Barcelona
const IN_APP = /\bLine\/|FBAN|FBAV|Instagram|Barcelona|Threads/i.test(navigator.userAgent);

function Page() {
  const [, section, id] = usePath().split('/');
  if (section === 'new') return <EditPage key="new" onDone={() => back()} onDeleted={home} onTags={() => go('/tags')} />;
  if (section === 'edit' && id) return <EditPage key={id} id={id} onDone={() => back()} onDeleted={home} onTags={() => go('/tags')} />;
  if (section === 'p' && id) {
    return (
      <UsePage
        key={id}
        id={id}
        initial={cachedNote(id)}
        onBack={() => back()}
        onEdit={() => go(`/edit/${id}`)}
        onMissing={() => {
          toast('找不到這筆筆記');
          replace('/');
        }}
      />
    );
  }
  if (section === 'settings') return <SettingsPage onBack={() => back()} onTags={() => go('/tags')} />;
  if (section === 'tags') return <TagsPage onBack={() => back()} />;
  return <ListPage onOpen={(noteId) => go(`/p/${noteId}`)} onNew={() => go('/new')} onSettings={() => go('/settings')} />;
}

/**
 * 打開或切回 App 時檢查一次。只在首頁和設定頁提示，避免打斷正在輸入的內容。
 * 開啟自動更新時，只有停在首頁、且是剛打開或離開超過一分鐘才直接重新載入。
 */
function UpdatePrompt() {
  const [ready, setReady] = useState(false);
  const section = usePath().split('/')[1];
  useEffect(() => {
    let hiddenAt = 0;
    const run = (fresh: boolean) =>
      findUpdate().then((latest) => {
        setReady(Boolean(latest));
        const atHome = !location.hash.replace(/^#\/?/, '');
        if (!latest || !fresh || !atHome || getPref('autoUpdate') === '0') return;
        try {
          // 同一版只自動試一次，避免快取還沒換好時一直重新載入。
          if (sessionStorage.getItem('pp.updated') === latest) return;
          sessionStorage.setItem('pp.updated', latest);
        } catch {
          return;
        }
        applyUpdate();
      }, () => {});
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else run(hiddenAt > 0 && Date.now() - hiddenAt > 60_000);
    };
    run(true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);
  if (!ready || (section && section !== 'settings')) return null;
  return (
    <button type="button" className="update-pill" onClick={applyUpdate}>
      有新版本・更新
    </button>
  );
}

export function App() {
  const [welcomed, setWelcomed] = useState(() => getPref('welcomed') === '1');
  const root = useRef<HTMLDivElement>(null);
  useMotion(
    root,
    () => {
      if (welcomed) return;
      gsap.from('.sheet', { yPercent: 110, duration: 0.9, delay: 0.2, ease: 'expo.out', clearProps: 'transform' });
      gsap.from('.sheet > *', { y: 20, autoAlpha: 0, duration: 0.6, stagger: 0.08, delay: 0.45, clearProps: 'transform,opacity,visibility' });
    },
    [],
  );
  return (
    <div className="shell" ref={root}>
      {IN_APP && <p className="in-app">目前在 App 內建瀏覽器，資料不會和 Safari／Chrome 互通。請改用 Safari 或 Chrome 開啟。</p>}
      <div inert={!welcomed}>
        <Page />
      </div>
      <UpdatePrompt />
      <ToastHost />
      {!welcomed && (
        <div className="mask">
          <div className="sheet glass" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
            <div className="lock" aria-hidden="true">🔒</div>
            <h2 id="welcome-title">資料只存在你的手機</h2>
            <p className="notice">圖片和 prompt 只存在這支手機的這個瀏覽器，不會上傳。換手機或清除瀏覽資料前，請先匯出備份。</p>
            {!isStandalone() && <p>想用主畫面版，請先加到主畫面再開始存。</p>}
            <button
              type="button"
              className="btn primary"
              autoFocus
              onClick={() => {
                setPref('welcomed', '1');
                setWelcomed(true);
              }}
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
