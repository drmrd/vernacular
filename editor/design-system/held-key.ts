import type { KeyboardEvent as ReactKeyboardEvent } from 'react'

// A held Enter repeats its keydown, and only the first press may act: a repeat would click a
// button again, or drive a drawing or placing tool again.
export function isRepeatedEnter(event: { key: string; repeat: boolean }): boolean {
  return event.key === 'Enter' && event.repeat
}

// The key handler of a button that gets the focus back when its menu or form closes. The key that
// closed it may still be held: a repeated Enter would open it again, and a repeated Escape would
// cancel the work behind it.
export function holdBackHeldKey(event: KeyboardEvent | ReactKeyboardEvent): void {
  if (isRepeatedEnter(event)) {
    event.preventDefault()
  }
  if (event.key === 'Escape' && event.repeat) {
    event.stopPropagation()
  }
}
