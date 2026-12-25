import type { NotificationApi } from '../editor/design-system'
import { importUnstoredAssetsText } from './asset-report-text'

/** The assets that a project opened as a new one lacks. */
export interface LackingAssets {
  readonly missingAssets: readonly string[]
  /** Those of the missing assets that the source supplied and the storage did not take. */
  readonly unstoredAssets: readonly string[]
}

/**
 * Warns apart of the assets that the source lacked, in the sentence of `lackedText`, and of those
 * that the storage did not take.
 */
export function warnOfMissingAssets(
  { missingAssets, unstoredAssets }: LackingAssets,
  notifications: NotificationApi,
  lackedText: (count: number) => string,
): void {
  const lackedBySource = missingAssets.length - unstoredAssets.length
  if (lackedBySource > 0) {
    notifications.warning(lackedText(lackedBySource))
  }
  if (unstoredAssets.length > 0) {
    notifications.warning(importUnstoredAssetsText(unstoredAssets.length))
  }
}
