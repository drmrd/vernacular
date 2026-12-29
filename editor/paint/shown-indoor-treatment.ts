import {
  surfaceKey,
  type DrawnIndoorFace,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'

type WholeWallSide = Pick<DrawnIndoorFace, 'wallId' | 'side'>

/** The surfaces that the stretches of a wall side draw, each one once. */
export function surfacesDrawnOnSide(
  { wallId, side }: WholeWallSide,
  faces: readonly DrawnIndoorFace[],
): readonly SurfaceRef[] {
  const drawn = faces
    .filter((face) => face.wallId === wallId && face.side === side)
    .map(({ surface }) => surface)
  return [...new Map(drawn.map((surface) => [surfaceKey(surface), surface])).values()]
}

/**
 * What a whole wall side shows indoors: its own finish, else the one that all its stretches draw.
 * Undefined when the stretches draw different surfaces.
 */
export function shownIndoorTreatment(
  { wallId, side }: WholeWallSide,
  faces: readonly DrawnIndoorFace[],
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
): SurfaceTreatment | undefined {
  const own = treatmentFor({ kind: 'wall-face', wallId, side })
  if (own !== undefined) return own
  const [drawn, ...others] = surfacesDrawnOnSide({ wallId, side }, faces)
  return drawn === undefined || others.length > 0 ? undefined : treatmentFor(drawn)
}
