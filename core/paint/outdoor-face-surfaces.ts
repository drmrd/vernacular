import type { SurfaceRef } from '../model/paint'
import type { SurfaceDrawList } from './surface-drawn-as'

/** The outdoor faces of one side of a wall. */
export function exteriorRegionRef(wallId: string, side: 'left' | 'right'): SurfaceRef {
  return { kind: 'wall-face', wallId, side, region: 'exterior' }
}

/** The wall's own cladding, the story cladding, then the whole side. */
export function outdoorFaceDrawList(
  wallId: string,
  side: 'left' | 'right',
  floorId: string,
): SurfaceDrawList {
  return [
    exteriorRegionRef(wallId, side),
    { kind: 'story-exterior', floorId },
    { kind: 'wall-face', wallId, side },
  ]
}
