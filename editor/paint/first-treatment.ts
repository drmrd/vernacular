import type { SurfaceRef, SurfaceTreatment } from '../../core'

/** The finish of the first surface in a draw list that has one. */
export function firstTreatmentOf(
  surfaces: readonly SurfaceRef[],
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
): SurfaceTreatment | undefined {
  return surfaces
    .map((surface) => treatmentFor(surface))
    .find((treatment) => treatment !== undefined)
}
