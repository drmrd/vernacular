import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

/** The ref of a text field that takes the focus, with its text selected, when it mounts. */
export function useFocusOnOpen(): RefObject<HTMLInputElement | null> {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  return ref
}

/** `ref` goes on the button that opens a form. After `giveBack()` the button takes the focus, in the commit that shows it. */
export function useOpenerFocus<E extends HTMLElement>(): {
  ref: RefObject<E | null>
  giveBack: () => void
} {
  const ref = useRef<E>(null)
  const isOwed = useRef(false)
  useLayoutEffect(() => {
    if (isOwed.current && ref.current) {
      ref.current.focus()
      isOwed.current = false
    }
  })
  const giveBack = (): void => {
    isOwed.current = true
  }
  return { ref, giveBack }
}
