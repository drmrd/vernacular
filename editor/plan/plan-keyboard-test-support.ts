import { act } from '@testing-library/react'
import { wasKeystrokeClaimed } from './keyboard-guard'

/** Presses Escape on the window and waits until the keystroke is settled; says if a tool claimed it. */
export async function pressEscape(): Promise<{ readonly claimed: boolean }> {
  const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
  await act(async () => {
    window.dispatchEvent(event)
    await new Promise((resolve) => setTimeout(resolve))
  })
  return { claimed: wasKeystrokeClaimed(event) }
}

export interface KeyPressInit {
  readonly shiftKey?: boolean
  /** True for a key held down, as the second and later keydown of one press. */
  readonly repeat?: boolean
}

/** Dispatches `times` keydown events for `key` on the window, each settled before the next. */
export async function press(key: string, times = 1, init: KeyPressInit = {}): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, ...init, bubbles: true, cancelable: true }),
      )
    })
  }
}
