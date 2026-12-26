import { useEffect } from 'react'
import { isSaveThatWorked, SAVE_FAILURE_TOAST_ID } from '../editor'
import { useNotifications } from '../editor/design-system'
import type { DocumentHandle } from '../session'

/**
 * Takes the notice of a failed save away when a save of the open project works or the project
 * closes. It lives above the editor, which unmounts while the Projects page shows.
 */
export function useStaleSaveNotice(handle: DocumentHandle | null): void {
  const { dismiss } = useNotifications()
  useEffect(() => {
    if (handle === null) return
    const stop = handle.subscribe(() => {
      if (isSaveThatWorked(handle.saveStatus())) dismiss(SAVE_FAILURE_TOAST_ID)
    })
    return () => {
      stop()
      dismiss(SAVE_FAILURE_TOAST_ID)
    }
  }, [handle, dismiss])
}
