// 主畫面版沒有瀏覽器工具列，所以版本檢查與重新載入要自己做。

/** 線上首頁引用的主程式跟目前這份不一樣就是有新版，回傳新版檔名；沒有新版回傳 null。沒網路時丟出錯誤。 */
export async function findUpdate(): Promise<string | null> {
  const current = document.querySelector('script[type="module"][src]')?.getAttribute('src');
  // 加上查詢字串，才不會拿到 service worker 預先快取的舊首頁。
  const response = await fetch(`./?check=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(String(response.status));
  const latest = /type="module"[^>]*\ssrc="([^"]+)"/.exec(await response.text())?.[1];
  return current && latest && latest !== current ? latest : null;
}

/** 重新載入到最新版；資料在 IndexedDB，不受影響。 */
export async function applyUpdate() {
  try {
    await (await navigator.serviceWorker?.getRegistration())?.update();
  } catch {
    /* 拿不到也照樣重新載入 */
  }
  location.reload();
}
