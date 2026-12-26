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

// For a press that may close a dialog. While its key is still held, the focus is back on the
// opener, and each repeat would press a button, select a plan element or cancel the work again, so
// a repeat stops at the window. The next press of the key that is no repeat also ends the hold,
// because a release outside the page is never reported.
export function ignoreKeyUntilReleased(key: string): void {
  const hold = new AbortController()
  const options = { capture: true, signal: hold.signal }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === key && event.repeat) {
      event.preventDefault()
      event.stopPropagation()
    } else if (event.key === key) {
      hold.abort()
    }
  }
  const onKeyUp = (event: KeyboardEvent): void => {
    if (event.key === key) {
      hold.abort()
    }
  }
  window.addEventListener('keydown', onKeyDown, options)
  window.addEventListener('keyup', onKeyUp, options)
}
