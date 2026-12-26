import { isTextEntry } from './keyboard-guard'

/**
 * Takes the focus off a text field, whose blur applies what was typed. The browser moves the focus
 * only after `pointerdown`, so a press that acts on `pointerdown` calls this first.
 */
export function endFocusedEntry(): void {
  const focused = document.activeElement
  if (focused instanceof HTMLElement && isTextEntry(focused)) focused.blur()
}
