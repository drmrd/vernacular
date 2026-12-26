import { useEffect, useRef } from 'react'
import { useNotifications } from '../design-system'
import type { SaveStatus } from '../../session'

// One id for the notice, so that whoever sees the failure end can take it away.
export const SAVE_FAILURE_TOAST_ID = 'save-failure'

/** True for the status of a save that worked. */
export function isSaveThatWorked(status: SaveStatus): boolean {
  return status === 'saved' || status === 'tab-only' || status === 'second-file'
}

// Raise one error toast on the transition into the error status, with a Retry action when a retry
// callback is supplied, and take it away on the transition into a save that worked. A ref tracks
// the previous status so re-renders that keep the status do not stack duplicate toasts or dismiss
// again. onRetry is an effect dependency for exhaustiveness, but the same transition guard shields
// against its identity churn: a changing onRetry while the status stays re-runs the effect without
// re-raising the toast.
export function useSaveFailureToast(status: SaveStatus, onRetry?: () => void): void {
  const { error, dismiss } = useNotifications()
  const previous = useRef<SaveStatus>(status)
  useEffect(() => {
    if (status === previous.current) return
    previous.current = status
    if (status === 'error') {
      error('Save failed. Your latest changes are not saved yet.', {
        id: SAVE_FAILURE_TOAST_ID,
        ...(onRetry ? { actions: [{ label: 'Retry', onAction: onRetry }] } : {}),
      })
    } else if (isSaveThatWorked(status)) {
      dismiss(SAVE_FAILURE_TOAST_ID)
    }
  }, [status, error, dismiss, onRetry])
}
