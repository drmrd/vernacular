// Box gutters for the invented sample porches, shared by the porch gutter tests.
import type { Porch, PorchEdge } from '../model/porch'
import type { RoofGutter } from '../model/roof'

const PORCH_GUTTER_WIDTH_MM = 150
const PORCH_GUTTER_DEPTH_MM = 100

/** A gutter that fits the 300 mm overhang of every sample porch. */
export const PORCH_GUTTER: RoofGutter = {
  kind: 'box',
  width: PORCH_GUTTER_WIDTH_MM,
  depth: PORCH_GUTTER_DEPTH_MM,
  liner: 'terne',
}

/** A set-porch-roof-gutters record for the south side of the schema fixture's main porch. */
export const FIXTURE_PORCH_GUTTERS = { ['porch-edge-south']: PORCH_GUTTER }

function requireEdges(porch: Porch, edgeIds: readonly string[]): void {
  const unknown = edgeIds.find((id) => !porch.outline.some((edge) => edge.id === id))
  if (unknown !== undefined) throw new Error(`The porch has no edge ${unknown}`)
}

/** The porch with the values stored on each named edge, whether or not the porch rules read them. */
export function withStoredValues(
  porch: Porch,
  edgeIds: readonly string[],
  values: Partial<PorchEdge>,
): Porch {
  requireEdges(porch, edgeIds)
  const outline = porch.outline.map((edge) =>
    edgeIds.includes(edge.id) ? { ...edge, ...values } : edge,
  )
  return { ...porch, outline }
}

/** The porch with a gutter on each named edge; the other edges stay as they are. */
export function withPorchGutters(
  porch: Porch,
  gutters: Readonly<Record<string, RoofGutter>>,
): Porch {
  requireEdges(porch, Object.keys(gutters))
  const outline = porch.outline.map((edge) => {
    const gutter = gutters[edge.id]
    return gutter === undefined ? edge : { ...edge, gutter: { ...gutter } }
  })
  return { ...porch, outline }
}
