import { useState } from 'react';
import { getPref } from '../core/prefs';
import { applyUpdate, hasUpdate } from '../core/update';
import { exportBackup, importBackup } from '../modules/backup/transfer';
import { SUPPORT_URL } from '../modules/support/config';
import { toast } from '../ui/toast';
import android1 from './guide/android-1.webp';
import android2 from './guide/android-2.webp';
import android3 from './guide/android-3.webp';
import ios1 from './guide/ios-1.webp';
import ios2 from './guide/ios-2.webp';
import ios3 from './guide/ios-3.webp';

// 仿真示意圖由配圖員產生；換網域時圖裡的網址要一起換。
const GUIDES = [
  {
    name: 'iPhone・Safari',
    hint: '看不到分享鈕？先點「⋯」',
    steps: [
      { text: '分享', image: ios1, alt: 'Safari 底部工具列中間的分享按鈕' },
      { text: '加入主畫面', image: ios2, alt: '分享選單裡的「加入主畫面」' },
      { text: '完成', image: ios3, alt: '主畫面上出現 Prompt 口袋圖示' },
    ],
  },
  {
    name: 'Android・Chrome',
    hint: '找不到？選「安裝並建立捷徑」',
    steps: [
      { text: '選單 ⋮', image: android1, alt: 'Chrome 右上角的三點選單' },
      { text: '加到主畫面', image: android2, alt: '選單裡的「加到主畫面」' },
      { text: '完成', image: android3, alt: '主畫面上出現 Prompt 口袋圖示' },
    ],
  },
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

  const onUpdate = async () => {
    setBusy(true);
    try {
      if (await hasUpdate()) return await applyUpdate();
      toast('已經是最新版');
    } catch {
      toast('沒有網路，稍後再試');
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
            <ol>
              {guide.steps.map((step, index) => (
                <li key={step.text}>
                  <img src={step.image} alt={step.alt} width="640" height="960" loading="lazy" />
                  {index + 1}. {step.text}
                </li>
              ))}
            </ol>
            <small>{guide.hint}</small>
          </figure>
        ))}
        <small>圖片為示意，實際畫面依手機版本略有不同。</small>
        <small>兩邊資料分開存放，不會自動同步。備份檔只在你手上。</small>
      </details>

      <button type="button" className="item glass" onClick={onUpdate} disabled={busy}>
        檢查更新
        <small>目前版本：{__BUILD__}</small>
      </button>

      {SUPPORT_URL && (
        <a className="item glass" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
          ☕ 請我喝杯咖啡
          <small>覺得好用的話，支持一下開發者</small>
        </a>
      )}
    </main>
  );
}
