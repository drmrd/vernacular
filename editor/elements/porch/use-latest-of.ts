import { useLayoutEffect, useRef, type RefObject } from 'react'

/** A ref to the value of the latest commit, for an effect that must not run again when it changes. */
export function useLatestOf<Value>(value: Value): RefObject<Value> {
  const latest = useRef(value)
  useLayoutEffect(() => {
    latest.current = value
  })
  return latest
}
