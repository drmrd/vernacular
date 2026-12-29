import { useRef } from 'react'

export const SCOPE_LABEL = 'Applies to'
const CHOSEN_SCOPE_SELECTOR = `[aria-label="${SCOPE_LABEL}"] [aria-pressed="true"]`

/**
 * A button that takes a finish off leaves the inspector with it, so the focus moves to the chosen
 * option of "Applies to".
 */
export function useTakeOff() {
  const sectionRef = useRef<HTMLElement>(null)
  function takeOff(clearFinish: () => void): void {
    clearFinish()
    sectionRef.current?.querySelector<HTMLElement>(CHOSEN_SCOPE_SELECTOR)?.focus()
  }
  return { sectionRef, takeOff }
}
