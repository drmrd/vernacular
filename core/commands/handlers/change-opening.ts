import { requireRule } from '../../model/require-rule'
import type { Opening, Project } from '../../model/types'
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

/** Replaces the named opening by `change(opening)`; all other openings stay reference-equal. */
export function changeOpening(
  state: Project,
  named: NamedOpening,
  change: (opening: Opening) => Opening,
): void {
  requireOpening(state, named)
  mapTargetFloor(state, named.floorId, (floor) => ({
    ...floor,
    openings: floor.openings.map((opening) =>
      opening.id === named.openingId ? change(opening) : opening,
    ),
  }))
}
