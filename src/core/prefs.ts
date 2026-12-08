// 小設定放 localStorage；讀寫失敗（例如被封鎖）不影響主要功能。
type Key = 'welcomed' | 'lastBackupAt' | 'reminderSnoozedAt' | 'tags' | 'view' | 'grouped' | 'moveDismissed' | 'autoUpdate';

export function getPref(key: Key): string | null {
  try {
    return localStorage.getItem(`pp.${key}`);
  } catch {
    return null;
  }
}

export function setPref(key: Key, value: string) {
  try {
    localStorage.setItem(`pp.${key}`, value);
  } catch {
    /* 忽略 */
  }
}
