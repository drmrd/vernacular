import type { NotificationApi } from '../editor/design-system'
import type { LackingAssets } from '../session'
import { unstoredAssetsText } from './asset-report-text'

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
    notifications.warning(unstoredAssetsText(unstoredAssets.length))
  }
}
