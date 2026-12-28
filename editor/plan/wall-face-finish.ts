import {
  outdoorFaceAt,
  outdoorFaceDrawList,
  surfaceDrawnAs,
  surfaceKey,
  wallFaceAt,
  type DrawnIndoorFace,
  type OutdoorFace,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import type { FacePlace } from './wall-face-strips'

/** The faces of the walls of one story, with the floor whose cladding the outdoor ones show. */
export interface StoryOutdoorFaces {
  readonly floorId: string
  readonly faces: readonly OutdoorFace[]
  /** The stretches toward a room, each with the surface whose finish it draws. */
  readonly indoor?: readonly DrawnIndoorFace[]
}

/**
 * RAW wall id (no `wall:` prefix), side, and distance from the start of the authored wall ->
 * treatment, or undefined when unpainted.
 */
export type WallFaceFinish = (
  wallId: string,
  side: 'left' | 'right',
  alongMm?: number,
) => SurfaceTreatment | undefined

/** With no story faces, no distance, or no room along the stretch, the entry of the whole side. */
export function wallFaceFinish(
  paint: Project['paint'],
  outdoor: StoryOutdoorFaces | null,
): WallFaceFinish {
  return (wallId, side, alongMm) => {
    const surface =
      outdoor === null || alongMm === undefined
        ? undefined
        : surfaceDrawnAt(paint, outdoor, { wallId, side, alongMm })
    return paint?.[surfaceKey(surface ?? { kind: 'wall-face', wallId, side })]
  }
}

function surfaceDrawnAt(
  paint: Project['paint'],
  { floorId, faces, indoor = [] }: StoryOutdoorFaces,
  place: FacePlace,
): SurfaceRef | undefined {
  return outdoorFaceAt(faces, place) === undefined
    ? wallFaceAt(indoor, place)?.surface
    : surfaceDrawnAs(paint, outdoorFaceDrawList(place.wallId, place.side, floorId))
}
