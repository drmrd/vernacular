import { roomSurfaceRef, surfaceKey, type SurfaceRef } from '../model/paint'
import type { IndoorFace } from '../scene/indoor-faces'
import type { PaintMap } from './room-finish'

/** The surface a wall in a room starts on: its whole side when that has an entry, else the walls of the room. */
export function indoorFaceStartSurface(
  { wallId, side, room }: IndoorFace,
  paint: PaintMap | undefined,
): SurfaceRef {
  const wholeSide: SurfaceRef = { kind: 'wall-face', wallId, side }
  return paint?.[surfaceKey(wholeSide)] === undefined
    ? roomSurfaceRef('room-walls', room)
    : wholeSide
}
