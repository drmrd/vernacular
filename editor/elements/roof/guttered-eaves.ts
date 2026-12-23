import { sameRoofGutter, type RoofEdge, type RoofGutter } from '../../../core'

/** An eave edge that has a gutter. */
export type GutteredEave = RoofEdge & { gutter: RoofGutter }

export function gutteredEaves(eaves: readonly RoofEdge[]): GutteredEave[] {
  return eaves.filter((eave): eave is GutteredEave => eave.gutter !== undefined)
}

/** The gutter that all of these eaves have, or undefined when there is none or two differ. */
export function sharedGutter(eaves: readonly GutteredEave[]): RoofGutter | undefined {
  const gutter = eaves[0]?.gutter
  return eaves.every((eave) => sameRoofGutter(eave.gutter, gutter)) ? gutter : undefined
}
