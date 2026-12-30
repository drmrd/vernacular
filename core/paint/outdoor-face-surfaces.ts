import type { SurfaceRef } from '../model/paint'
import type { SurfaceDrawList } from './surface-drawn-as'

/** The outdoor faces of one side of a wall. */
export function exteriorRegionRef(wallId: string, side: 'left' | 'right'): SurfaceRef {
  return { kind: 'wall-face', wallId, side, region: 'exterior' }
}

/** The outside of a whole story. */
export function storyExteriorRef(floorId: string): SurfaceRef {
  return { kind: 'story-exterior', floorId }
}

/** The wall's own cladding, the story cladding, then the whole side. */
export function outdoorFaceDrawList(
  wallId: string,
  side: 'left' | 'right',
  floorId: string,
): SurfaceDrawList {
  return [
    exteriorRegionRef(wallId, side),
    storyExteriorRef(floorId),
    { kind: 'wall-face', wallId, side },
  ]
}
