import {
  outdoorFaceAt,
  outdoorFaceDrawList,
  surfaceDrawnAs,
  surfaceKey,
  type OutdoorFace,
  type Project,
  type SurfaceTreatment,
} from '../../core'

/** The outdoor faces of one story, with the floor whose cladding they show. */
export interface StoryOutdoorFaces {
  readonly floorId: string
  readonly faces: readonly OutdoorFace[]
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

/** With no story faces, or no distance, the entry of the whole side. */
export function wallFaceFinish(
  paint: Project['paint'],
  outdoor: StoryOutdoorFaces | null,
): WallFaceFinish {
  return (wallId, side, alongMm) => {
    const isOutdoors =
      outdoor !== null &&
      alongMm !== undefined &&
      outdoorFaceAt(outdoor.faces, { wallId, side, alongMm }) !== undefined
    const surface = isOutdoors
      ? surfaceDrawnAs(paint, outdoorFaceDrawList(wallId, side, outdoor.floorId))
      : ({ kind: 'wall-face', wallId, side } as const)
    return paint?.[surfaceKey(surface)]
  }
}
