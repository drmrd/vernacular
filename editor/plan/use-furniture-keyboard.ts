import { isTextEntry, useArmedToolKeydown } from './keyboard-guard'

// The key that rotates the placement ghost while placing furniture.
const ROTATE_KEY = 'r'

export interface FurnitureKeyboardDeps {
  /** Whether a chosen piece can be placed, which gives R a ghost to turn. */
  armed: boolean
  rotateArmed: () => void
}

function turnsGhost(event: KeyboardEvent): boolean {
  if (isTextEntry(event.target) || event.metaKey || event.ctrlKey) {
    return false
  }
  return event.key.toLowerCase() === ROTATE_KEY
}

/**
 * Binds the R key on the window to rotate the placement ghost while a chosen piece can be placed.
 * Inert with nothing to place and while a form control is focused. R is claimed in the capture
 * phase, so a walk beside the plan leaves it alone in either order of mounting. The turn stays in
 * the bubble phase, which an open dialog can still hold the key back from.
 */
export function useFurnitureKeyboard({ armed, rotateArmed }: FurnitureKeyboardDeps): void {
  useArmedToolKeydown(
    armed,
    (event) => {
      if (turnsGhost(event)) event.preventDefault()
    },
    { capture: true },
  )
  useArmedToolKeydown(armed, (event) => {
    if (turnsGhost(event)) rotateArmed()
  })
}
