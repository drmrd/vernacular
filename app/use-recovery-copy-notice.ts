import { useEffect } from 'react'
import { useNotifications } from '../editor/design-system'
import type { DocumentHandle } from '../session'

export const RECOVERY_COPY_NOT_WRITTEN =
  'The open project was saved, but its recovery copy could not be written. If the browser closes during a save or after a failed one, the changes in that save are lost. The storage may be full. Export the project to keep a copy elsewhere.'

const BANNER_ID = 'recovery-copy-missing'

/** Shows a banner while the last save of the open project has no recovery copy behind it. */
export function useRecoveryCopyNotice(handle: DocumentHandle | null): void {
  const { banner, dismiss } = useNotifications()
  useEffect(() => {
    if (handle === null) return
    // Acts on a change only, so that a banner the user dismissed stays away.
    let shown = false
    const follow = () => {
      if (handle.recoveryCopyMissing() === shown) return
      shown = !shown
      if (shown) {
        banner({
          id: BANNER_ID,
          severity: 'warning',
          message: RECOVERY_COPY_NOT_WRITTEN,
          dismissible: true,
        })
      } else {
        dismiss(BANNER_ID)
      }
    }
    follow()
    const stop = handle.subscribe(follow)
    return () => {
      stop()
      dismiss(BANNER_ID)
    }
  }, [handle, banner, dismiss])
}
