import {
  clampOpeningWidth,
  formatAdaptiveLength,
  narrowestOpeningWidth,
  positionForWidth,
  resizeOpening,
  resizeOpeningEdge,
  widestOnHostWall,
  type Bay,
  type Opening,
  type OpeningDimensions,
  type OpeningSurroundings,
  type ProjectCommand,
  type UnitPreferences,
} from '../../core'

/** What an opening shares its floor with, which its width has to fit between. */
interface WallNeighbors extends OpeningSurroundings {
  openings: readonly Opening[]
  bays: readonly Bay[]
}

/**
 * The explanation the width field carries when a same-wall neighbor or the end of the wall is what
 * keeps the opening from growing, and nothing when the opening can still grow freely.
 * Derived from the model on every render rather than remembered from the last
 * resize, so it survives the remount an edit to the opening triggers.
 */
export function widthLimitNotice(
  opening: Opening,
  { walls, openings, bays }: WallNeighbors,
  preferences: UnitPreferences,
): string | undefined {
  const wallLimitMm = widestOnHostWall(opening, walls)
  const neighborLimitMm = clampOpeningWidth(opening, Number.POSITIVE_INFINITY, openings, bays)
  const limitMm = Math.min(neighborLimitMm, wallLimitMm)
  if (!Number.isFinite(limitMm) || opening.width < limitMm) {
    return undefined
  }
  const limitedTo = `Limited to ${formatAdaptiveLength(limitMm, preferences)}`
  if (wallLimitMm < neighborLimitMm) {
    return `${limitedTo} by the end of this wall.`
  }
  const openingLimitMm = clampOpeningWidth(opening, Number.POSITIVE_INFINITY, openings)
  const neighbor = openingLimitMm === limitMm ? 'opening' : 'bay'
  return `${limitedTo} by a neighboring ${neighbor} on this wall.`
}

/** A new size for an opening on a floor. */
interface ResizeRequest {
  floorId: string
  opening: Opening
  dimensions: OpeningDimensions
}

/**
 * The one command that gives the opening the size. A new width that does not fit around the center
 * slides the opening along its wall until it does. A width with no room is sent as it was asked for,
 * so the project refuses it and says why.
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
