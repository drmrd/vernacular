import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Bay, BayFacetWindow } from '../model/bay'
import type { Opening } from '../model/types'
import { DEFAULT_BAY_JAMB_MM } from '../registries/bay-types'
import { MIN_OPENING_WIDTH_MM } from '../topology/openings'
import { facetLengths } from './bay-facets'
import { BAY_MESSAGES } from './bay-messages'
import { checkWindowHeights } from './bay-value-rules'

/** The width of a window on its facet. One with no width of its own leaves a jamb at each end. */
export function windowWidthOnFacet(
  window: Pick<BayFacetWindow, 'width'>,
  facetLength: number,
  jamb: number,
): number {
  return window.width ?? facetLength - 2 * jamb
}

/**
 * The message of the first rule that the window breaks on its facet, or undefined for none. A
 * window with no width of its own keeps its setting on a facet too short for it, and derivation
 * then draws no window there.
 */
export function checkFacetWindow(
  window: BayFacetWindow,
  facetLength: number,
  jamb: number,
): string | undefined {
  const refusal = checkWindowHeights(window)
  if (refusal !== undefined) return refusal
  const width = windowWidthOnFacet(window, facetLength, jamb)
  const isWideEnough = window.width === undefined || window.width >= MIN_OPENING_WIDTH_MM
  if (!isWideEnough) return BAY_MESSAGES.windowTooNarrow
  const slack = (facetLength - width) / 2 - jamb + LENGTH_TOLERANCE_MM
  if (slack < 0) return BAY_MESSAGES.windowTooWideForTheFacet
  if (!(Math.abs(window.offset ?? 0) <= slack)) return BAY_MESSAGES.windowOffTheFacet
  return undefined
}

/**
 * The place and the width that a window takes on its facet: moved, and then narrowed, to keep the
 * jamb at each end. Undefined when that leaves less than the smallest opening.
 */
export function fittedWindow(
  window: Pick<BayFacetWindow, 'width' | 'offset'>,
  facetLength: number,
  jamb: number,
): Pick<Opening, 'position' | 'width'> | undefined {
  const widest = facetLength - 2 * jamb
  const width = Math.min(window.width ?? widest, widest)
  if (width < MIN_OPENING_WIDTH_MM - LENGTH_TOLERANCE_MM) return undefined
  const slack = (widest - width) / 2
  const offset = Math.max(-slack, Math.min(window.offset ?? 0, slack))
  return { position: facetLength / 2 + offset, width }
}

/** The least solid wall that the bay keeps at each end of a facet. */
export function jambOf(bay: Bay): number {
  return bay.glazing?.jamb ?? DEFAULT_BAY_JAMB_MM
}

/** The message of the first window of the bay that does not fit its facet, or undefined for none. */
export function checkBayWindows(bay: Bay): string | undefined {
  const jamb = jambOf(bay)
  return facetLengths(bay)
    .map((length, index) => {
      const window = bay.facets?.[index]?.window
      return window && checkFacetWindow(window, length, jamb)
    })
    .find((refusal) => refusal !== undefined)
}
