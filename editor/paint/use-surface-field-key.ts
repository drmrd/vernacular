import {
  isRoomSurface,
  roomElementOf,
  surfaceKey,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import { isSameElementAfterChange } from '../elements/same-element-after-change'
import { useKeyWhileSame } from '../elements/use-key-while-same'

interface SurfaceInGraph {
  readonly surface: SurfaceRef
  readonly graph: SceneGraph
}

/** Whether both name one surface, also when its room got another id between the two graphs. */
function isSameSurfaceAfterChange(before: SurfaceInGraph, after: SurfaceInGraph): boolean {
  if (surfaceKey(before.surface) === surfaceKey(after.surface)) return true
  if (before.surface.kind !== after.surface.kind) return false
  if (!isRoomSurface(before.surface) || !isRoomSurface(after.surface)) return false
  return isSameElementAfterChange(
    { element: roomElementOf(before.surface.roomId), graph: before.graph },
    { element: roomElementOf(after.surface.roomId), graph: after.graph },
  )
}

/**
 * The React key for the fields of a surface, a new one for each other surface. It stays the same
 * when only the id of a room changes: the first finish of a room makes its record, and the field
 * that typed the finish keeps the focus.
 */
export function useSurfaceFieldKey(surface: SurfaceRef, graph: SceneGraph): number {
  return useKeyWhileSame({ surface, graph }, isSameSurfaceAfterChange)
}
