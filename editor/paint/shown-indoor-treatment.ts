import {
  sameContentAtEveryDepth,
  type DrawnIndoorFace,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'

type WholeWallSide = Pick<DrawnIndoorFace, 'wallId' | 'side'>

/**
 * The finishes that the stretches of a wall side draw, each one once by its content. Undefined
 * stands for the stretches with no finish.
 */
export function finishesDrawnOnSide(
  { wallId, side }: WholeWallSide,
  faces: readonly DrawnIndoorFace[],
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
): readonly (SurfaceTreatment | undefined)[] {
  const drawn = faces
    .filter((face) => face.wallId === wallId && face.side === side)
    .map(({ surface }) => treatmentFor(surface))
  return drawn.filter(
    (finish, index) => drawn.findIndex((other) => sameContentAtEveryDepth(other, finish)) === index,
  )
}

/**
 * What a whole wall side shows indoors: its own finish, else the one that all its stretches draw.
 * Undefined when the stretches draw different finishes.
 */
export function shownIndoorTreatment(
  { wallId, side }: WholeWallSide,
  faces: readonly DrawnIndoorFace[],
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
): SurfaceTreatment | undefined {
  const own = treatmentFor({ kind: 'wall-face', wallId, side })
  if (own !== undefined) return own
  const [drawn, ...others] = finishesDrawnOnSide({ wallId, side }, faces, treatmentFor)
  return others.length > 0 ? undefined : drawn
}
