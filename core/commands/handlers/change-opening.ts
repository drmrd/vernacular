import { LENGTH_TOLERANCE_MM } from '../../geometry/tolerance'
import { requireRule } from '../../model/require-rule'
import type { Floor, Opening, Project, Wall } from '../../model/types'
import { keptOnHostWall, reachPastHostWall } from '../../topology/openings'
import { requireClearWall } from '../../topology/require-clear-wall'
import { requireOpeningWidth } from '../../topology/require-opening-width'
import { requireWithinWall } from '../../topology/require-within-wall'
import { mapTargetFloor } from './map-target-floor'
import { requireFloor } from './require-floor'

/** The opening that a command names, and the floor that has to hold it. */
export interface NamedOpening {
  readonly floorId: string
  readonly openingId: string
}

export function requireOpening(state: Project, { floorId, openingId }: NamedOpening): void {
  requireRule(
    requireFloor(state, floorId).openings.some((opening) => opening.id === openingId),
    'opening/not-on-floor',
    `Opening ${openingId} does not exist on floor ${floorId}`,
  )
}

/** Replaces the named opening by the result of `change`; all other openings stay reference-equal. */
export function changeOpening(
  state: Project,
  named: NamedOpening,
  change: (opening: Opening, floor: Floor) => Opening,
): void {
  requireOpening(state, named)
  mapTargetFloor(state, named.floorId, (floor) => ({
    ...floor,
    openings: floor.openings.map((opening) =>
      opening.id === named.openingId ? change(opening, floor) : opening,
    ),
  }))
}

/**
 * How far past its wall a changed opening may reach. One that stays in its place may reach as far as
 * it did, so an opening that a shortened wall left past its end can still become narrower.
 */
function reachToKeep(before: Opening, changed: Opening, walls: readonly Wall[]): number {
  return changed.position === before.position ? reachPastHostWall(before, walls) : 0
}

/**
 * Whether a changed opening is narrower and both its jambs are drawn within the stretch where it was
 * drawn before. Such a change can add no overlap, so an opening that a short wall draws on top of
 * another one can still become narrower. The stored widths tell, because a wall shorter than the
 * opening draws both at one width.
 */
function onlyGivesUpWall(before: Opening, changed: Opening, walls: readonly Wall[]): boolean {
  if (changed.width >= before.width) return false
  const drawnBefore = keptOnHostWall(before, walls)
  const drawn = keptOnHostWall(changed, walls)
  const roomForShift = (drawnBefore.width - drawn.width) / 2
  return Math.abs(drawn.position - drawnBefore.position) <= roomForShift + LENGTH_TOLERANCE_MM
}

/**
 * Changes the stretch of wall that the named opening takes up, and refuses one that is too
 * narrow, that is not clear, or that leaves the wall. An opening that keeps its stretch is not asked,
 * so a stored break of these rules blocks no other change to it. One that only gives up wall is not
 * asked for a clear wall.
 */
export function changeOpeningStretch(
  state: Project,
  named: NamedOpening,
  change: (opening: Opening) => Opening,
): void {
  changeOpening(state, named, (opening, floor) => {
    const changed = change(opening)
    const keepsStretch = changed.position === opening.position && changed.width === opening.width
    if (keepsStretch) return changed
    const { walls } = floor
    requireOpeningWidth(changed, {
      walls,
      units: state.meta.units,
      widthBefore: opening.width,
    })
    requireWithinWall(changed, walls, reachToKeep(opening, changed, walls))
    if (!onlyGivesUpWall(opening, changed, walls)) requireClearWall(changed, floor)
    return changed
  })
}
