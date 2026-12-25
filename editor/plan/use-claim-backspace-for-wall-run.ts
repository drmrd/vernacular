import { useEffect } from 'react'
import { claimKeystroke } from './keyboard-guard'
import type { WallRun } from './use-wall-run'

/**
 * Claims Backspace for an open wall run, so the shortcut that deletes the selection stands down.
 * That shortcut listens on the window from the mount of the editor, before the wall tool does, so
 * the claim is made in the capture phase. The step back itself stays with the wall tool's own
 * listener, which an open dialog can still hold the key back from.
 */
export function useClaimBackspaceForWallRun({ state }: WallRun): void {
  const open = state.phase === 'drawing'
  useEffect(() => {
    if (!open) {
      return undefined
    }
    const claimBackspace = (event: KeyboardEvent): void => {
      if (event.key === 'Backspace') {
        claimKeystroke(event)
      }
    }
    window.addEventListener('keydown', claimBackspace, true)
    return () => window.removeEventListener('keydown', claimBackspace, true)
  }, [open])
}
