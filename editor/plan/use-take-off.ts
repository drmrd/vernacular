import { useRef } from 'react'
import { flushSync } from 'react-dom'

export const SCOPE_LABEL = 'Applies to'
const CHOSEN_SCOPE_SELECTOR = `[aria-label="${SCOPE_LABEL}"] [aria-pressed="true"]`

/** Runs what takes a finish off, and then moves the focus. */
export type TakeOff = (clearFinish: () => void) => void

/**
 * A button that takes a finish off leaves the inspector with it, so the focus moves to the chosen
 * option of "Applies to".
 */
export function useTakeOff() {
  const sectionRef = useRef<HTMLElement>(null)
  const takeOff: TakeOff = (clearFinish) => {
    // The chosen option can change with the finish, so the change has to be on screen first.
    flushSync(clearFinish)
    sectionRef.current?.querySelector<HTMLElement>(CHOSEN_SCOPE_SELECTOR)?.focus()
  }
  return { sectionRef, takeOff }
}
