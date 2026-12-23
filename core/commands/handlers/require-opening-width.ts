import { LENGTH_TOLERANCE_MM } from '../../geometry/tolerance'
import { pathLength, wallPath } from '../../geometry/wall-path'
import { requireRule } from '../../model/require-rule'
import type { Opening, UnitSystem, Wall } from '../../model/types'
import { MIN_OPENING_WIDTH_MM, narrowestOpeningWidth } from '../../topology/openings'
import { formatAdaptiveLength } from '../../units/format-adaptive-length'
import { preferencesForUnits } from '../../units/preferences-for-units'

interface OpeningWidthContext {
  readonly walls: readonly Wall[]
  /** The unit system that the sentence gives the narrowest width in. */
  readonly units: UnitSystem
  /** The width of an opening that stands already. */
  readonly widthBefore?: number
}

function isOnTooShortAWall(opening: Opening, walls: readonly Wall[]): boolean {
  const hostWall = walls.find((wall) => wall.id === opening.hostWallId)
  return hostWall !== undefined && pathLength(wallPath(hostWall)) < MIN_OPENING_WIDTH_MM
}

function narrowestWidthSentence(units: UnitSystem): string {
  const narrowest = formatAdaptiveLength(MIN_OPENING_WIDTH_MM, preferencesForUnits(units))
  return `An opening must be at least ${narrowest} wide`
}

/** Requires that the opening is wide enough. The sentence blames a wall that has room for none. */
export function requireOpeningWidth(
  opening: Opening,
  { walls, units, widthBefore }: OpeningWidthContext,
): void {
  requireRule(
    opening.width >= narrowestOpeningWidth(widthBefore) - LENGTH_TOLERANCE_MM,
    'opening/minimum-width',
    isOnTooShortAWall(opening, walls)
      ? 'This wall is too short for an opening'
      : narrowestWidthSentence(units),
  )
}
