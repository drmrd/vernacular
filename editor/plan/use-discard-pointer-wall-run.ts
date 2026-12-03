import { useEffect } from 'react'
import type { Point } from '../../core'
import type { RunScope } from './run-scope'

export interface PointerWallRunResets {
  setPointer: (pointer: Point | null) => void
  clearSnap: () => void
}

/**
 * Clears the cursor and the snap indicator when the tool or the floor changes, the
 * way Escape does. The wall run itself goes idle in `useWallRun`, which keeps the
 * walls it already committed; this hook clears the pointer state that belongs to
 * the canvas rather than to the run, so no stale rubber band or snap marker is
 * left behind.
 *
 * The effect lists the scope's fields, never the scope object, which is new on every
 * render and would clear the cursor each time.
 */
export function useDiscardPointerWallRun(
  { tool, activeFloorId }: RunScope,
  { setPointer, clearSnap }: PointerWallRunResets,
): void {
  useEffect(() => {
    setPointer(null)
    clearSnap()
  }, [tool, activeFloorId, setPointer, clearSnap])
}
