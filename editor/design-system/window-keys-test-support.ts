import { onTestFinished, vi } from 'vitest'

/** Counts the presses of a key that get as far as the window, where the editor listens. */
export function pressesAtTheWindow(key: string) {
  const heard = vi.fn()
  const listen = (event: KeyboardEvent) => {
    if (event.key === key) heard()
  }
  window.addEventListener('keydown', listen)
  onTestFinished(() => window.removeEventListener('keydown', listen))
  return heard
}
