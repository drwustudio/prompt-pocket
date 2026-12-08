import { useState } from 'react';
import { getPref, setPref } from '../core/prefs';
import { applyUpdate, findUpdate } from '../core/update';
import { exportBackup, importBackup } from '../modules/backup/transfer';
import { SUPPORT_URL } from '../modules/support/config';
import { Icon } from '../ui/Icon';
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
  const [auto, setAuto] = useState(() => getPref('autoUpdate') !== '0');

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
      if (await findUpdate()) return await applyUpdate();
      toast('已經是最新版');
    } catch {
      toast('沒有網路，稍後再試');
    } finally {
      setBusy(false);
    }
  };

  const toggleAuto = (on: boolean) => {
    setAuto(on);
    setPref('autoUpdate', on ? '1' : '0');
  };

  return (
    <main className="page">
      <header className="top">
        <h1>設定</h1>
        <button type="button" className="chip glass" onClick={onBack}>返回</button>
      </header>
      <p className="notice">資料只存在這支手機的這個瀏覽器，不會上傳。換手機或清除瀏覽資料前，請先匯出備份。</p>

      <h2 className="set-title">資料</h2>
      <button type="button" className="set-row glass" onClick={onTags}>
        <span className="set-name">管理標籤</span>
        <span className="set-icon"><Icon name="tag" /></span>
      </button>
      <button type="button" className="set-row glass" onClick={onExport} disabled={busy}>
        <span className="set-name">匯出備份</span>
        <span className="set-meta">{lastBackup ? new Date(lastBackup).toLocaleDateString('zh-TW') : '尚未備份'}</span>
        <span className="set-icon"><Icon name="export" /></span>
      </button>
      <label className="set-row glass">
        <span className="set-name">匯入備份</span>
        <span className="set-icon"><Icon name="import" /></span>
        <input type="file" accept=".json,application/json" className="visually-hidden" disabled={busy} onChange={(e) => onImport(e.target)} />
      </label>
      {importError && <p className="error" role="alert">{importError}</p>}

      <h2 className="set-title">說明</h2>
      <details className="guide-box glass">
        <summary className="set-row">
          <span className="set-name">加到主畫面・搬資料</span>
          <span className="set-icon"><Icon name="help" /></span>
        </summary>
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

      <h2 className="set-title">版本</h2>
      <button type="button" className="set-row glass" onClick={onUpdate} disabled={busy}>
        <span className="set-name">檢查更新</span>
        <span className="set-meta">{__BUILD__}</span>
        <span className="set-icon"><Icon name="refresh" /></span>
      </button>
      <label className="set-row glass">
        <span className="set-name">自動更新</span>
        <input type="checkbox" role="switch" className="switch" checked={auto} onChange={(e) => toggleAuto(e.target.checked)} />
      </label>

      {SUPPORT_URL && (
        <a className="set-row glass" href={SUPPORT_URL} target="_blank" rel="noopener noreferrer">
          <span className="set-name">請我喝杯咖啡</span>
          <span className="set-icon" aria-hidden="true">☕</span>
        </a>
      )}
      <p className="legal">© drwustudio・商業使用請先告知</p>
    </main>
  );
}
