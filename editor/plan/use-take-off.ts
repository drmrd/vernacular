import { useRef } from 'react'
import { flushSync } from 'react-dom'

export const SCOPE_LABEL = 'Applies to'

/** Runs what takes a finish off, and then moves the focus. */
export type TakeOff = (clearFinish: () => void) => void

/**
 * A button that takes a finish off leaves the inspector with it, so the focus moves to the chosen
 * option of the group with the label.
 */
export function useTakeOff(groupLabel: string = SCOPE_LABEL) {
  const sectionRef = useRef<HTMLElement>(null)
  const takeOff: TakeOff = (clearFinish) => {
    // The chosen option can change with the finish, so the change has to be on screen first.
    flushSync(clearFinish)
    const chosenOption = `[aria-label="${groupLabel}"] [aria-pressed="true"]`
    sectionRef.current?.querySelector<HTMLElement>(chosenOption)?.focus()
  }
  return { sectionRef, takeOff }
}
