import type { ToolId } from '../tools/active-tool-context'
import { isActivationPressAlreadyHandled } from './activation-keys'
import {
  buttonOwnsEnter,
  claimKeystroke,
  ownsKeystroke,
  useArmedToolKeydown,
} from './keyboard-guard'

interface WallKeyboardDeps {
  tool: ToolId
  finish: () => void
  backspace: () => void
  // Abandons a run in progress; reports whether there was one to abandon.
  cancel: () => boolean
}

/**
 * Escape abandons the run, Enter ends it, and Backspace undoes the last segment.
 * An Enter or Space an entity proxy already handled, or an Enter a focused button
 * owns, is not a run key, so it must not finish the run.
 *
 * useArmedToolKeydown keeps the window listener stable across renders.
 */
export function useWallKeyboard({ tool, finish, backspace, cancel }: WallKeyboardDeps): void {
  useArmedToolKeydown(tool === 'draw-wall', (event) => {
    if (
      ownsKeystroke(event.target, event.key) ||
      buttonOwnsEnter(event.target, event.key) ||
      isActivationPressAlreadyHandled(event)
    ) {
      return
    }
    if (event.key === 'Escape') {
      // Claim the key only when there was a run to abandon; at rest the ladder
      // moves on and Escape returns to the select tool.
      if (cancel()) {
        claimKeystroke(event)
      }
    } else if (event.key === 'Enter') {
      finish()
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      backspace()
    }
  })
}
