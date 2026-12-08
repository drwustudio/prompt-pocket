import type { PromptNote } from './types';

/**
 * 匯入時決定要不要用備份蓋掉手機上的版本。
 * 本機沒有、或備份較新就寫入；本機已刪除而備份裡還在，視為要救回來。
 */
export function shouldImport(local: PromptNote | undefined, incoming: PromptNote): boolean {
  if (!local) return true;
  if (local.deletedAt && !incoming.deletedAt) return true;
  return incoming.updatedAt > local.updatedAt;
}
