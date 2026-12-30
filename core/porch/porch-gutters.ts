import type { Porch, PorchEdge } from '../model/porch'
import type { RoofEdge, RoofGutter } from '../model/roof'
import { roofGutterFit, type RoofGutterFit } from '../roof/roof-gutter-fit'
import { withoutGutter } from '../roof/stray-gutters'
import { DEFAULT_PORCH_ROOF } from './porch-parameters'
import { isOpenEave, porchRoofEdge } from './porch-roof'
import { porchRoofSides, type PorchRoofSide } from './porch-roof-bodies'
import { woundStoredPorch } from './porch-winding'

/**
 * The roof sides that the outline gives with a roof, also while the porch has none: `porchRoofSides`
 * joins no edges into one side when the roof is off.
 */
export function roofSidesOfOutline(porch: Porch): PorchRoofSide[] {
  return porchRoofSides({ ...porch, roof: porch.roof ?? DEFAULT_PORCH_ROOF })
}

/**
 * The eave sides of the porch roof as roof edges: the id and the start of the first edge of each
 * side, with the gutter of that edge. A porch whose roof is off has the sides that it has with one.
 */
export function porchGutterSides(porch: Porch): RoofEdge[] {
  const sideIds = new Set(roofSidesOfOutline(porch).map(({ edgeIds }) => edgeIds[0]))
  return woundStoredPorch(porch)
    .outline.filter((edge) => sideIds.has(edge.id) && isOpenEave(edge))
    .map(porchRoofEdge)
}

/** What the overhang of the porch roof does to its gutters. A porch with no roof shows none. */
export function porchGutterFit(porch: Porch): RoofGutterFit {
  if (porch.roof === undefined) return 'none'
  return roofGutterFit({ outline: porchGutterSides(porch), overhang: porch.roof.overhang })
}

/** The porch with the gutter of each named side on every edge of that side; `null` removes it. */
export function porchWithGutters(
  porch: Porch,
  gutters: Readonly<Record<string, RoofGutter | null>>,
): Porch {
  const sides = roofSidesOfOutline(porch)
  const gutterBySideId = new Map<string | undefined, RoofGutter | null>(Object.entries(gutters))
  const outline = porch.outline.map((edge) => {
    const side = sides.find(({ edgeIds }) => edgeIds.includes(edge.id))
    const gutter = gutterBySideId.get(side?.edgeIds[0])
    if (gutter === undefined) return edge
    return gutter === null ? withoutGutter(edge) : { ...edge, gutter }
  })
  return { ...porch, outline }
}

/**
 * The outline without the gutter of each edge that is no open eave. An edge that has no such gutter
 * stays the same object.
 */
export function withoutStrayPorchGutters(outline: readonly PorchEdge[]): PorchEdge[] {
  return outline.map((edge) =>
    edge.gutter === undefined || isOpenEave(edge) ? edge : withoutGutter(edge),
  )
}
