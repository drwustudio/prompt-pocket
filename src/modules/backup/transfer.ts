// 匯出／匯入的畫面端流程：設定頁與首頁提示共用。
import { setPref } from '../../core/prefs';
import { repository } from '../../core/repository';
import { BACKUP_LIMIT, buildBackup, parseBackup } from './backup';

/** 是否從主畫面圖示開啟（iPhone 主畫面版的資料和 Safari 分開存放）。 */
export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** 產生備份檔交給使用者存放；使用者在分享面板按取消則回傳 false。 */
export async function exportBackup(): Promise<boolean> {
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
      if ((error as Error).name === 'AbortError') return false;
    }
  }
  if (!shared) {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  }
  setPref('lastBackupAt', new Date().toISOString());
  return true;
}

/** 回傳匯入結果的說明；失敗時丟出可直接顯示的中文訊息，原本資料不變。 */
export async function importBackup(file: File): Promise<string> {
  try {
    if (file.size > BACKUP_LIMIT) throw new Error('檔案超過 100MB，無法匯入');
    const { notes, images } = parseBackup(await file.text());
    const count = await repository.merge(notes, images);
    return count ? `已匯入 ${count} 筆` : '手機上的資料已經是最新的';
  } catch (error) {
    const reason = error instanceof Error && /[一-鿿]/.test(error.message) ? error.message : '寫入失敗，可能是空間不足';
    throw new Error(`${reason}。原本的資料沒有變動。`);
  }
}
