import {
  boxGutterPresetFor,
  entryRoundingMm,
  sameRoofGutter,
  type PeriodId,
  type RoofEdge,
  type RoofGutter,
  type UnitSystem,
} from '../../../core'
import { DEFAULT_ENTRY_UNIT } from '../../plan/default-entry-unit'

/** An eave edge that has a gutter. */
export type GutteredEave = RoofEdge & { gutter: RoofGutter }

/** The eaves among the edges that have a gutter. One that a file stores on a gable does not count. */
export function gutteredEaves(edges: readonly RoofEdge[]): GutteredEave[] {
  return edges.filter(
    (edge): edge is GutteredEave => edge.kind === 'eave' && edge.gutter !== undefined,
  )
}

/** The gutter that all of these eaves have, or undefined when there is none or two differ. */
export function sharedGutter(eaves: readonly GutteredEave[]): RoofGutter | undefined {
  const gutter = eaves[0]?.gutter
  return eaves.every((eave) => sameRoofGutter(eave.gutter, gutter)) ? gutter : undefined
}

/** The gutter that the preset of the period gives. */
export function gutterOfPeriod(period: PeriodId): RoofGutter {
  const { width, depth, liner } = boxGutterPresetFor(period)
  return { kind: 'box', width, depth, liner }
}

/**
 * A new gutter for a roof with these: the size they share and the liner they share, and the
 * preset's where they have none or differ.
 */
export function newGutterLike(eaves: readonly GutteredEave[], preset: RoofGutter): RoofGutter {
  const { width, depth, liner } = eaves[0]?.gutter ?? preset
  const shareSize = eaves.every(({ gutter }) => gutter.width === width && gutter.depth === depth)
  const shareLiner = eaves.every(({ gutter }) => gutter.liner === liner)
  return { ...preset, ...(shareSize && { width, depth }), ...(shareLiner && { liner }) }
}

/** The nearest of the lengths that are within the rounding of the typed one, if any are. */
function nearestWithin(
  roundingMm: number,
  typed: number,
  lengths: readonly number[],
): number | undefined {
  const distance = (mm: number): number => Math.abs(mm - typed)
  return lengths
    .filter((mm) => distance(mm) <= roundingMm)
    .sort((a, b) => distance(a) - distance(b))[0]
}

/**
 * The changes with a width or depth that is within the rounding of its field of the one of another
 * gutter set to exactly that one, or to the nearest of several. The field shows a rounded length, so
 * the user means the same size.
 */
export function matchedToOthers(
  changes: Partial<RoofGutter>,
  others: readonly GutteredEave[],
  units: UnitSystem,
): Partial<RoofGutter> {
  const roundingMm = entryRoundingMm(DEFAULT_ENTRY_UNIT[units])
  const matched = { ...changes }
  for (const size of ['width', 'depth'] as const) {
    const typed = changes[size]
    if (typed === undefined) continue
    const sizes = others.map(({ gutter }) => gutter[size])
    matched[size] = nearestWithin(roundingMm, typed, sizes) ?? typed
  }
  return matched
}
