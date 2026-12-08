import { useState } from 'react';
import { getPref, setPref } from '../core/prefs';
import { repository } from '../core/repository';
import { BACKUP_LIMIT, buildBackup, parseBackup } from '../modules/backup/backup';
import { SUPPORT_URL } from '../modules/support/config';
import { toast } from '../ui/toast';
import androidGuide from './guide/android.webp';
import iosGuide from './guide/ios.webp';

// 圖解由配圖員產生，圖上不放字，步驟文字放這裡。
const GUIDES = [
  { name: 'iPhone・Safari', image: iosGuide, steps: ['分享', '加入主畫面', '完成'], alt: '點下方分享鈕，再點加入主畫面，圖示就出現在主畫面', hint: '看不到分享鈕？先點「⋯」' },
  { name: 'Android・Chrome', image: androidGuide, steps: ['選單 ⋮', '加到主畫面', '完成'], alt: '點右上角三點選單，再點加到主畫面，圖示就出現在主畫面', hint: '' },
];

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
        {GUIDES.map((guide) => (
          <figure className="guide" key={guide.name}>
            <figcaption>{guide.name}</figcaption>
            <img src={guide.image} alt={guide.alt} width="1080" height="720" loading="lazy" />
            <ol>
              {guide.steps.map((step, index) => (
                <li key={step}>{index + 1}. {step}</li>
              ))}
            </ol>
            {guide.hint && <small>{guide.hint}</small>}
          </figure>
        ))}
        <small>加入前先匯出備份，加入後再匯入。</small>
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
