// Box gutters for the invented sample porches, shared by the porch gutter tests.
import type { Porch } from '../model/porch'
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

/** The porch with a gutter on each named edge; the other edges stay as they are. */
export function withPorchGutters(
  porch: Porch,
  gutters: Readonly<Record<string, RoofGutter>>,
): Porch {
  const unknown = Object.keys(gutters).find((id) => !porch.outline.some((edge) => edge.id === id))
  if (unknown !== undefined) throw new Error(`The porch has no edge ${unknown}`)
  const outline = porch.outline.map((edge) => {
    const gutter = gutters[edge.id]
    return gutter === undefined ? edge : { ...edge, gutter: { ...gutter } }
  })
  return { ...porch, outline }
}
