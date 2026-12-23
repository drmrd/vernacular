import {
  formatLengthLimit,
  LENGTH_TOLERANCE_MM,
  narrowestOpeningWidth,
  positionForWidth,
  resizeOpening,
  resizeOpeningEdge,
  roomOfOpening,
  type Opening,
  type OpeningDimensions,
  type OpeningSurroundings,
  type ProjectCommand,
  type UnitPreferences,
} from '../../core'
import type { CommitOutcome } from './rejection-message'

type Neighbor = 'opening' | 'bay'

/** The widest that an opening can become on its wall, and the sentence that says so. */
export interface OpeningWidthLimit {
  readonly widestMm: number
  readonly sentence: string
}

/** What stands at the two ends of the free stretch around the opening, without the wall ends. */
function neighborsAtEnds(opening: Opening, surroundings: OpeningSurroundings): Neighbor[] {
  const room = roomOfOpening(opening, surroundings)
  const withoutBays = roomOfOpening(opening, { ...surroundings, bays: [] })
  const wall = roomOfOpening(opening, { ...surroundings, openings: [], bays: [] })
  return (['from', 'to'] as const)
    .filter((end) => room[end] !== wall[end])
    .map((end) => (room[end] === withoutBays[end] ? 'opening' : 'bay'))
}

function limitedBy([first, second]: readonly Neighbor[]): string {
  if (first === undefined) return 'the length of this wall'
  if (second === undefined) return `a neighboring ${first} on this wall`
  if (first === second) return `the neighboring ${first}s on this wall`
  return `a neighboring ${first} and a neighboring ${second} on this wall`
}

/**
 * How wide the opening can become when it slides along the free stretch of its wall that it stands
 * in, or undefined when nothing bounds that stretch.
 */
export function openingWidthLimit(
  opening: Opening,
  surroundings: OpeningSurroundings,
  preferences: UnitPreferences,
): OpeningWidthLimit | undefined {
  const { from, to } = roomOfOpening(opening, surroundings)
  const widestMm = to - from
  if (!Number.isFinite(widestMm)) return undefined
  const cause = limitedBy(neighborsAtEnds(opening, surroundings))
  const sentence = `Limited to ${formatLengthLimit(widestMm, preferences)} by ${cause}.`
  return { widestMm, sentence }
}

/** The sentence of the limit for an opening that is as wide as it can be, and nothing for another. */
export function widthLimitNotice(
  { width }: Opening,
  limit: OpeningWidthLimit | undefined,
): string | undefined {
  const isAtLimit = limit !== undefined && width >= limit.widestMm - LENGTH_TOLERANCE_MM
  return isAtLimit ? limit.sentence : undefined
}

/**
 * The outcome with the sentence of the limit in place of the rule's when the project refused a width
 * past the limit, so that the field names a width that fits.
 */
export function explainedByLimit(
  outcome: CommitOutcome,
  width: number,
  limit: OpeningWidthLimit | undefined,
): CommitOutcome {
  const isPastLimit = limit !== undefined && width > limit.widestMm
  if (outcome?.status !== 'rejected' || !isPastLimit) return outcome
  return { ...outcome, rejection: { ...outcome.rejection, message: limit.sentence } }
}

/** A new size for an opening on a floor. */
interface ResizeRequest {
  floorId: string
  opening: Opening
  dimensions: OpeningDimensions
}

/**
 * The one command that gives the opening the size. A new width that does not fit around the center
 * slides the opening along its wall until it does. A width below the narrowest is raised to it. A
 * width with no room is sent as it was asked for, so the project refuses it.
 */
export function resizeWithinWall(
  { floorId, opening, dimensions }: ResizeRequest,
  surroundings: OpeningSurroundings,
): ProjectCommand {
  if (dimensions.width === opening.width) return resizeOpening(floorId, opening.id, dimensions)
  const width = Math.max(dimensions.width, narrowestOpeningWidth(opening.width))
  const position = positionForWidth(opening, width, surroundings) ?? opening.position
  return position === opening.position
    ? resizeOpening(floorId, opening.id, { ...dimensions, width })
    : resizeOpeningEdge(floorId, opening.id, width, position)
}
