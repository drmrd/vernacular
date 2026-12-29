import {
  crossingsAtHeight,
  faceCoverAt,
  outdoorFaceAt,
  outdoorFaceDrawList,
  PLAN_FINISH_HEIGHT_MM,
  surfaceDrawnAs,
  surfaceKey,
  wallFaceAt,
  type DrawnIndoorFace,
  type FinishRegionInput,
  type OutdoorFace,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
  type WallFaceCovers,
} from '../../core'
import type { CutsBeside, FacePlace } from './wall-face-strips'

/** The finish regions over the faces of one story. */
export interface StoryAreas {
  readonly input: FinishRegionInput
  readonly covers: readonly WallFaceCovers[]
}

/** The faces of the walls of one story, with the floor whose cladding the outdoor ones show. */
export interface StoryOutdoorFaces {
  readonly floorId: string
  readonly faces: readonly OutdoorFace[]
  /** The stretches toward a room, each with the surface whose finish it draws. */
  readonly indoor?: readonly DrawnIndoorFace[]
  readonly areas?: StoryAreas
}

/**
 * RAW wall id (no `wall:` prefix), side, and distance from the start of the authored wall ->
 * treatment, or undefined when unpainted.
 */
export interface WallFaceFinish {
  (wallId: string, side: 'left' | 'right', alongMm?: number): SurfaceTreatment | undefined
  /** Where a finish region begins or ends at the height that the plan shows. */
  readonly cutsBeside?: CutsBeside
}

/** With no story faces, no distance, or no room along the stretch, the entry of the whole side. */
export function wallFaceFinish(
  paint: Project['paint'],
  outdoor: StoryOutdoorFaces | null,
): WallFaceFinish {
  const covers = outdoor?.areas?.covers ?? []
  const treatmentAt: WallFaceFinish = (wallId, side, alongMm) => {
    const surface =
      outdoor === null || alongMm === undefined
        ? undefined
        : surfaceDrawnAt(paint, outdoor, { wallId, side, alongMm })
    return paint?.[surfaceKey(surface ?? { kind: 'wall-face', wallId, side })]
  }
  return Object.assign(treatmentAt, { cutsBeside: cutsOfCovers(covers) })
}

function cutsOfCovers(covers: readonly WallFaceCovers[]): CutsBeside {
  return ({ wallId, side }) =>
    covers
      .filter((face) => face.wallId === wallId && face.side === side)
      .flatMap((face) => face.covers.flatMap(({ pieces }) => pieces))
      .flatMap((piece) => crossingsAtHeight(piece, PLAN_FINISH_HEIGHT_MM))
}

function surfaceDrawnAt(
  paint: Project['paint'],
  { floorId, faces, indoor = [], areas }: StoryOutdoorFaces,
  place: FacePlace,
): SurfaceRef | undefined {
  const cover = faceCoverAt(areas?.covers ?? [], { ...place, heightMm: PLAN_FINISH_HEIGHT_MM })
  if (cover !== undefined) return cover.surface
  return outdoorFaceAt(faces, place) === undefined
    ? wallFaceAt(indoor, place)?.surface
    : surfaceDrawnAs(paint, outdoorFaceDrawList(place.wallId, place.side, floorId))
}
