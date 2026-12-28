import { exteriorRegionRef, outdoorFaceAt, type OutdoorFace, type SurfaceRef } from '../../core'
import type { WallFaceHit } from './hit-test-wall-face'

/** The surface that a hit points at: the exterior region of the side where the side stands
 *  outdoors, else the whole side. */
export function wallFaceSurfaceAt(hit: WallFaceHit, faces: readonly OutdoorFace[]): SurfaceRef {
  const { wallId, side } = hit
  return outdoorFaceAt(faces, hit)
    ? exteriorRegionRef(wallId, side)
    : { kind: 'wall-face', wallId, side }
}
