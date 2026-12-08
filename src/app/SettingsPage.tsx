import { useState } from 'react';
import { getPref, setPref } from '../core/prefs';
import { repository } from '../core/repository';
import { BACKUP_LIMIT, buildBackup, parseBackup } from '../modules/backup/backup';
import { SUPPORT_URL } from '../modules/support/config';
import { toast } from '../ui/toast';

export function SettingsPage({ onBack, onTags }: { onBack: () => void; onTags: () => void }) {
  const [busy, setBusy] = useState(false);
  const [importError, setImportError] = useState('');
  const [lastBackup, setLastBackup] = useState(() => getPref('lastBackupAt'));

  const exportBackup = async () => {
    setBusy(true);
    try {
      const { notes, images } = await repository.dump();
      const name = `prompt-備份-${new Date().toLocaleDateString('sv-SE')}.json`;
      const file = new File([await buildBackup(notes, images)], name, { type: 'application/json' });
      let shared = false;
      // 手機優先用分享面板（可存到「檔案」或雲端硬碟）；不支援就下載。
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          shared = true;
        } catch (error) {
          if ((error as Error).name === 'AbortError') return;
        }
      }
      if (!shared) {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
      }
      const now = new Date().toISOString();
      setPref('lastBackupAt', now);
      setLastBackup(now);
      toast('備份檔已產生，請確認有存好');
    } catch {
      toast('匯出失敗，請再試一次');
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setImportError('');
    if (file.size > BACKUP_LIMIT) return setImportError('檔案超過 100MB，無法匯入');
    setBusy(true);
    try {
      const { notes, images } = parseBackup(await file.text());
      const count = await repository.merge(notes, images);
      toast(count ? `已匯入 ${count} 筆` : '手機上的資料已經是最新的');
    } catch (error) {
      const reason = error instanceof Error && /[一-鿿]/.test(error.message) ? error.message : '寫入失敗，可能是空間不足';
      setImportError(`${reason}。原本的資料沒有變動。`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="page">
      <header className="top">
        <h1>設定</h1>
        <button type="button" className="chip glass" onClick={onBack}>返回</button>
      </header>
      <p className="note-box glass">資料只存在這支手機的這個瀏覽器，不會上傳。換手機或清除瀏覽資料前，請先匯出備份。</p>

      <button type="button" className="item glass" onClick={onTags}>
        管理標籤
        <small>新增、改名、刪除</small>
      </button>
      <button type="button" className="item glass" onClick={exportBackup} disabled={busy}>
        匯出備份
        <small>上次備份：{lastBackup ? new Date(lastBackup).toLocaleDateString('zh-TW') : '尚未備份'}</small>
      </button>
      <label className="item glass">
        匯入備份
        <small>從備份檔還原，較新的版本會保留</small>
        <input type="file" accept=".json,application/json" className="visually-hidden" disabled={busy} onChange={(e) => importBackup(e.target)} />
      </label>
      {importError && <p className="error" role="alert">{importError}</p>}

      <details className="item glass">
        <summary>加到主畫面</summary>
        <small>iPhone：用 Safari 開啟 → 分享按鈕 →「加入主畫面」。</small>
        <small>Android：用 Chrome 開啟 → 右上角選單 →「加到主畫面」。</small>
        <small>主畫面版和瀏覽器版的資料可能分開存放，請先匯出備份，加入後再匯入。</small>
      </details>

      {SUPPORT_URL && (
        <a className="item glass" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
          ☕ 請我喝杯咖啡
          <small>覺得好用的話，支持一下開發者</small>
        </a>
      )}
    </main>
  );
}
