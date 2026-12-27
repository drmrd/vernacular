import { outdoorFaceDrawList, type SurfaceRef, type SurfaceTreatment } from '../../core'

/** One side of a wall, with the story that the wall stands on. */
export interface OutdoorWallSide {
  wallId: string
  side: 'left' | 'right'
  floorId: string
}

/** What an outdoor face shows: its own cladding, else that of its story, else the whole side. */
export function shownOutdoorTreatment(
  { wallId, side, floorId }: OutdoorWallSide,
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
): SurfaceTreatment | undefined {
  return outdoorFaceDrawList(wallId, side, floorId)
    .map((surface) => treatmentFor(surface))
    .find((treatment) => treatment !== undefined)
}
