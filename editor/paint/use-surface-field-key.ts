import { useState } from 'react'
import {
  isRoomSurface,
  roomElementOf,
  surfaceKey,
  type SceneGraph,
  type SurfaceRef,
} from '../../core'
import { isSameElementAfterChange } from '../elements/same-element-after-change'

interface SurfaceInGraph {
  readonly surface: SurfaceRef
  readonly graph: SceneGraph
}

function isInSameRoomAfterChange(before: SurfaceInGraph, after: SurfaceInGraph): boolean {
  if (!isRoomSurface(before.surface) || !isRoomSurface(after.surface)) return false
  return isSameElementAfterChange(
    { element: roomElementOf(before.surface.roomId), graph: before.graph },
    { element: roomElementOf(after.surface.roomId), graph: after.graph },
  )
}

/**
 * The React key for the fields of a surface, a new one for each other surface. It stays the same
 * when only the id of a room changes: the first finish of a room makes its record, and the field
 * that typed the finish keeps the focus. The part after the kind is a count, as in
 * `useInspectorKey`.
 */
export function useSurfaceFieldKey(surface: SurfaceRef, graph: SceneGraph): string {
  const [seen, setSeen] = useState({ surface, graph, count: 0 })
  const isSameSurface = surfaceKey(seen.surface) === surfaceKey(surface)
  if (!isSameSurface || seen.graph !== graph) {
    const staysOnSurface = isSameSurface || isInSameRoomAfterChange(seen, { surface, graph })
    setSeen({ surface, graph, count: staysOnSurface ? seen.count : seen.count + 1 })
  }
  return `${surface.kind} ${seen.count}`
}
