import { useState } from 'react';
import { getPref, setPref } from '../core/prefs';
import { EditPage } from '../modules/notes/EditPage';
import { cachedNote, ListPage } from '../modules/notes/ListPage';
import { UsePage } from '../modules/notes/UsePage';
import { ToastHost, toast } from '../ui/toast';
import { back, go, home, replace, usePath } from './nav';
import { SettingsPage } from './SettingsPage';

const IN_APP = /\bLine\/|FBAN|FBAV|Instagram/i.test(navigator.userAgent);

function Page() {
  const [, section, id] = usePath().split('/');
  if (section === 'new') return <EditPage key="new" onDone={() => back()} onDeleted={home} />;
  if (section === 'edit' && id) return <EditPage key={id} id={id} onDone={() => back()} onDeleted={home} />;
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
  if (section === 'settings') return <SettingsPage onBack={() => back()} />;
  return <ListPage onOpen={(noteId) => go(`/p/${noteId}`)} onNew={() => go('/new')} onSettings={() => go('/settings')} />;
}

export function App() {
  const [welcomed, setWelcomed] = useState(() => getPref('welcomed') === '1');
  return (
    <div className="shell">
      {IN_APP && <p className="in-app">目前在 App 內建瀏覽器，資料不會和 Safari／Chrome 互通。請改用 Safari 或 Chrome 開啟。</p>}
      <div inert={!welcomed}>
        <Page />
      </div>
      <ToastHost />
      {!welcomed && (
        <div className="mask">
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
            <div className="lock" aria-hidden="true">🔒</div>
            <h2 id="welcome-title">資料只存在你的手機</h2>
            <p>
              圖片和 prompt 存在這支手機的這個瀏覽器，<mark>不會上傳</mark>。
            </p>
            <p>清除瀏覽資料會一起刪除，請定期備份。</p>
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
