import { colorFromHex } from '../color/color'
import { solidTreatment, surfaceKey, type SurfaceTreatment } from '../model/paint'
import { facetWallId } from '../scene/bay-node-id'

export type FacetFaces = Partial<Record<'left' | 'right', SurfaceTreatment>>

export const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
export const CREAM = solidTreatment(colorFromHex('#efe6cf'), 'satin')
export const BRICK = solidTreatment(colorFromHex('#8a4b3a'), 'satin')

/** The same treatment on both faces of a facet. */
export const both = (treatment: SurfaceTreatment): FacetFaces => ({
  left: treatment,
  right: treatment,
})

const SIDES = ['left', 'right'] as const

/** Paint entries of a bay: the faces of facet n stand at place n, and `undefined` is a bare facet. */
export function facetPaint(
  bayId: string,
  facets: readonly (FacetFaces | undefined)[],
): Record<string, SurfaceTreatment> {
  const entries = facets.flatMap((faces, index) =>
    SIDES.flatMap((side): [string, SurfaceTreatment][] => {
      const treatment = faces?.[side]
      if (treatment === undefined) return []
      const wallId = facetWallId(bayId, index)
      return [[surfaceKey({ kind: 'wall-face', wallId, side }), treatment]]
    }),
  )
  return Object.fromEntries(entries)
}
