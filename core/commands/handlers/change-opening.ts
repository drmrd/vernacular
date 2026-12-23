import { requireRule } from '../../model/require-rule'
import type { Floor, Opening, Project } from '../../model/types'
import { mapTargetFloor } from './map-target-floor'
import { requireClearWall } from './require-clear-wall'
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
 * Changes the stretch of wall that the named opening takes up, and refuses one that is not clear.
 * An opening that keeps its stretch is not asked, so a stored overlap blocks no other change to it.
 */
export function changeOpeningStretch(
  state: Project,
  named: NamedOpening,
  change: (opening: Opening) => Opening,
): void {
  changeOpening(state, named, (opening, floor) => {
    const changed = change(opening)
    const keepsStretch = changed.position === opening.position && changed.width === opening.width
    if (!keepsStretch) requireClearWall(changed, floor)
    return changed
  })
}
