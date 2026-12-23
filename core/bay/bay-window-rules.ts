import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Bay, BayFacetWindow } from '../model/bay'
import type { Floor, Opening } from '../model/types'
import { DEFAULT_BAY_JAMB_MM } from '../registries/bay-types'
import { builtinElementTypes, openingTypeProjects } from '../registries/element-types'
import { getEntry } from '../registries/registry'
import { effectiveWallThickness } from '../scene/construction-profile'
import { MIN_OPENING_WIDTH_MM } from '../topology/openings'
import { facetFaceSpans, type BayFace, type FacetFaceSpan } from './bay-face-measures'
import { bayForm, facetLengths } from './bay-facets'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'
import { checkWindowHeights } from './bay-value-rules'

/** The least solid wall at the start and at the end of a facet, in millimeters. */
export type FacetJambs = readonly [start: number, end: number]

const BAY_FACES: readonly BayFace[] = ['outer', 'inner']
const BOX_POST_MM = 100
const SOLID_POST_MM = 50
const LEAST_GLASS_MM = 100
/** The least jamb past the corner of the shorter face of a mitered corner: a stout glazing bar. */
const LEAST_JAMB_PAST_MITER_MM = 12.5

/** A bay and the thickness of its host wall, which its facets take when the bay sets none. */
export interface HostedBay {
  readonly bay: Bay
  readonly hostThickness: number
}

/** A host wall that is gone draws no facet wall, so its thickness asks for no jamb. */
export function hostedOn(bay: Bay, floor: Floor): HostedBay {
  const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
  return { bay, hostThickness: hostWall === undefined ? 0 : effectiveWallThickness(hostWall) }
}

/** The span of a facet between its posts: its width, and its middle from the start of the facet. */
export interface FacetClearSpan {
  readonly width: number
  readonly middle: number
}

function clearSpanBetween(facetLength: number, [start, end]: FacetJambs): FacetClearSpan {
  const width = facetLength - start - end
  return { width, middle: start + width / 2 }
}

/**
 * The message of the first rule that the window breaks on its facet, or undefined for none. A
 * window with no width of its own keeps its setting on a facet too short for it, and derivation
 * then draws no window there.
 */
export function checkFacetWindow(
  window: BayFacetWindow,
  facetLength: number,
  jambs: FacetJambs,
): BayMessage | undefined {
  const windowType = getEntry(builtinElementTypes, window.type)
  if (windowType && openingTypeProjects(windowType)) return BAY_MESSAGES.projectingWindowOnAFacet
  const refusal = checkWindowHeights(window)
  if (refusal !== undefined) return refusal
  const widest = clearSpanBetween(facetLength, jambs).width
  const width = window.width ?? widest
  const isWideEnough = window.width === undefined || window.width >= MIN_OPENING_WIDTH_MM
  if (!isWideEnough) return BAY_MESSAGES.windowTooNarrow
  const slack = (widest - width) / 2 + LENGTH_TOLERANCE_MM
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
  clear: FacetClearSpan,
): Pick<Opening, 'position' | 'width'> | undefined {
  const width = Math.min(window.width ?? clear.width, clear.width)
  if (width < MIN_OPENING_WIDTH_MM - LENGTH_TOLERANCE_MM) return undefined
  const slack = (clear.width - width) / 2
  const offset = Math.max(-slack, Math.min(window.offset ?? 0, slack))
  return { position: clear.middle + offset, width }
}

/** The least solid wall that the bay keeps at each end of a facet. */
function jambOf(bay: Bay): number {
  return bay.glazing?.jamb ?? DEFAULT_BAY_JAMB_MM
}

function hasHungSash(window: BayFacetWindow | undefined): boolean {
  if (window === undefined) return false
  return getEntry(builtinElementTypes, window.type)?.opening?.family === 'window-hung'
}

function isHung(bay: Bay, index: number): boolean {
  return hasHungSash(bay.facets?.[index]?.window)
}

/** The whole post between two facets before any is dropped: a box post beside a hung sash. */
function fullPost(bay: Bay, before: number, after: number): number {
  return isHung(bay, before) || isHung(bay, after) ? BOX_POST_MM : SOLID_POST_MM
}

/** An index before the first facet or past the last stands for the host wall. */
function isHostWall(bay: Bay, neighbor: number): boolean {
  return neighbor < 0 || neighbor >= facetLengths(bay).length
}

/**
 * How far the corner of the shorter face of a mitered corner stands back from the corner of the
 * centerline. The shorter face is the one of the two that stands back the farther.
 */
function miterSetback({ bay, hostThickness }: HostedBay, index: number, side: -1 | 1): number {
  const length = facetLengths(bay)[index] as number
  const setbacks = BAY_FACES.map((face) => {
    const { start, end } = facetFaceSpans(bay, hostThickness, face)[index] as FacetFaceSpan
    return side === -1 ? start : length - end
  })
  return Math.max(...setbacks)
}

/** The least jamb at an end of a facet: the window keeps clear of the mitered corner. */
function miterJamb(hosted: HostedBay, index: number, side: -1 | 1): number {
  return miterSetback(hosted, index, side) + LEAST_JAMB_PAST_MITER_MM
}

/** The jamb that a facet keeps at an end, before any is dropped. A shared post gives half of it. */
function postJamb(bay: Bay, index: number, side: -1 | 1): number {
  const neighbor = index + side
  if (isHostWall(bay, neighbor)) return isHung(bay, index) ? BOX_POST_MM : SOLID_POST_MM
  return fullPost(bay, Math.min(index, neighbor), Math.max(index, neighbor)) / 2
}

function fullJamb(hosted: HostedBay, index: number, side: -1 | 1): number {
  return Math.max(postJamb(hosted.bay, index, side), miterJamb(hosted, index, side))
}

/**
 * Whether the facet would have less than the least glass between its posts. It reads the posts
 * before any is dropped, so that dropping one post never makes another facet cramped.
 */
function isCramped(hosted: HostedBay, index: number): boolean {
  const length = facetLengths(hosted.bay)[index] ?? 0
  const fullJambs: FacetJambs = [fullJamb(hosted, index, -1), fullJamb(hosted, index, 1)]
  return clearSpanBetween(length, fullJambs).width < LEAST_GLASS_MM
}

/** A post is one member shared by two facets; a box post becomes solid beside a cramped facet. */
function postBetween(hosted: HostedBay, before: number, after: number): number {
  const isCrampedBeside = isCramped(hosted, before) || isCramped(hosted, after)
  return isCrampedBeside ? SOLID_POST_MM : fullPost(hosted.bay, before, after)
}

function droppedPostJamb(hosted: HostedBay, index: number, side: -1 | 1): number {
  const neighbor = index + side
  if (isHostWall(hosted.bay, neighbor)) {
    return isHung(hosted.bay, index) && !isCramped(hosted, index) ? BOX_POST_MM : SOLID_POST_MM
  }
  return postBetween(hosted, Math.min(index, neighbor), Math.max(index, neighbor)) / 2
}

function jambAt(hosted: HostedBay, index: number, side: -1 | 1): number {
  const isBow = bayForm(hosted.bay) === 'bow'
  const jamb = isBow ? droppedPostJamb(hosted, index, side) : jambOf(hosted.bay)
  return Math.max(jamb, miterJamb(hosted, index, side))
}

/**
 * The jambs of a facet. A bow gives each facet half of the post that it shares with its neighbor,
 * and the whole jamb of its own sash at the host wall. Other bays keep the jamb of their glazing.
 * No end of any bay has less than its miter asks.
 */
function facetJambs(hosted: HostedBay, index: number): FacetJambs {
  return [jambAt(hosted, index, -1), jambAt(hosted, index, 1)]
}

/** The span of a facet between its posts, given the length of the facet. */
export function facetClearSpan(
  hosted: HostedBay,
  index: number,
  facetLength: number,
): FacetClearSpan {
  return clearSpanBetween(facetLength, facetJambs(hosted, index))
}

/**
 * The message of the first window of the bay that does not fit its facet, or undefined for none.
 * Given the facets to check, the windows of the others still shape the posts but are not checked.
 */
export function checkBayWindows(
  hosted: HostedBay,
  onlyFacets?: readonly number[],
): BayMessage | undefined {
  return facetLengths(hosted.bay)
    .map((length, index) => {
      const isChecked = onlyFacets?.includes(index) ?? true
      const window = isChecked ? hosted.bay.facets?.[index]?.window : undefined
      return window && checkFacetWindow(window, length, facetJambs(hosted, index))
    })
    .find((refusal) => refusal !== undefined)
}
