import {
  clampOpeningWidth,
  formatAdaptiveLength,
  narrowestOpeningWidth,
  type Bay,
  type Opening,
  type OpeningDimensions,
  type UnitPreferences,
} from '../../core'

/** What an opening shares its wall with, and how wide the wall itself lets it become. */
export interface OpeningWidthLimits {
  openings: readonly Opening[]
  bays: readonly Bay[]
  wallLimitMm: number
}

/**
 * The explanation the width field carries when a same-wall neighbor or the end of the wall is what
 * keeps the opening from growing, and nothing when the opening can still grow freely.
 * Derived from the model on every render rather than remembered from the last
 * resize, so it survives the remount an edit to the opening triggers.
 */
export function widthLimitNotice(
  opening: Opening,
  { openings, bays, wallLimitMm }: OpeningWidthLimits,
  preferences: UnitPreferences,
): string | undefined {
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

/** The dimensions with the width raised to the narrowest, kept clear of the neighbors, and on the wall. */
export function withinWidthLimits(
  opening: Opening,
  dimensions: OpeningDimensions,
  { openings, bays, wallLimitMm }: OpeningWidthLimits,
): OpeningDimensions {
  const wideEnough = Math.max(dimensions.width, narrowestOpeningWidth(opening.width))
  const clearWidth = clampOpeningWidth(opening, wideEnough, openings, bays)
  return { ...dimensions, width: Math.min(clearWidth, wallLimitMm) }
}
