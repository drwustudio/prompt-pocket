import { useState } from 'react';
import { getPref } from '../core/prefs';
import { exportBackup, importBackup } from '../modules/backup/transfer';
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

  const onExport = async () => {
    setBusy(true);
    try {
      if (await exportBackup()) {
        setLastBackup(getPref('lastBackupAt'));
        toast('備份檔已產生，請確認有存好');
      }
    } catch {
      toast('匯出失敗，請再試一次');
    } finally {
      setBusy(false);
    }
  };

  const onImport = async (input: HTMLInputElement) => {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    setImportError('');
    setBusy(true);
    try {
      toast(await importBackup(file));
    } catch (error) {
      setImportError((error as Error).message);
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
      <button type="button" className="item glass" onClick={onExport} disabled={busy}>
        匯出備份
        <small>上次備份：{lastBackup ? new Date(lastBackup).toLocaleDateString('zh-TW') : '尚未備份'}</small>
      </button>
      <label className="item glass">
        匯入備份
        <small>從備份檔還原，較新的版本會保留</small>
        <input type="file" accept=".json,application/json" className="visually-hidden" disabled={busy} onChange={(e) => onImport(e.target)} />
      </label>
      {importError && <p className="error" role="alert">{importError}</p>}

      <details className="item glass">
        <summary>加到主畫面・搬資料</summary>
        <ol className="steps">
          <li>在瀏覽器版按「匯出備份」，存到手機</li>
          <li>照下圖加到主畫面</li>
          <li>開主畫面版，按「匯入備份」</li>
        </ol>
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
        <small>兩邊資料分開存放，不會自動同步。備份檔只在你手上。</small>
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
