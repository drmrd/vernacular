import { useCallback, useSyncExternalStore } from 'react'

function subscribeToPointerLock(onChange: () => void): () => void {
  document.addEventListener('pointerlockchange', onChange)
  return () => document.removeEventListener('pointerlockchange', onChange)
}

/** True while the element, or something inside it, holds the browser's pointer lock. */
export function usePointerLockedWithin(element: Element | null): boolean {
  const lockedWithin = useCallback(
    () => element?.contains(document.pointerLockElement) ?? false,
    [element],
  )
  return useSyncExternalStore(subscribeToPointerLock, lockedWithin)
}
