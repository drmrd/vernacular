import { claimKeystroke, useArmedToolKeydown } from './keyboard-guard'

/**
 * Claims Backspace while an armed tool has something open that Backspace takes back, so the
 * shortcut that deletes the selection stands down. A held key stays claimed after the last thing is
 * taken back: only a fresh press deletes. That shortcut listens on the window from the mount of the
 * editor, before a tool does, so the claim is made in the capture phase. The step back itself stays
 * with the tool's own listener, which an open dialog can still hold the key back from.
 */
export function useClaimBackspaceWhile(armed: boolean, isOpen: () => boolean): void {
  useArmedToolKeydown(
    armed,
    (event) => {
      if (event.key === 'Backspace' && (event.repeat || isOpen())) {
        claimKeystroke(event)
      }
    },
    { capture: true },
  )
}
