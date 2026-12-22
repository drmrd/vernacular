import { requireRule } from '../../model/require-rule'
import type { Opening, Project } from '../../model/types'
import { assertNonNegativeLength } from '../../units/length-bounds'
import type { CommandHandler, CommandOf } from '../command'
import type { OpeningCommands } from './opening-commands'
import { mapTargetFloor } from './map-target-floor'
import { requireFloor } from './require-floor'

export const SET_OPENING_PROJECTION = 'floor/set-opening-projection'

export interface SetOpeningProjectionParams {
  floorId: string
  openingId: string
  /** Millimeters from the outer face of the host wall; null clears it to the default of the type. */
  projection: number | null
}

export function setOpeningProjection(
  floorId: string,
  openingId: string,
  projection: number | null,
): CommandOf<OpeningCommands, typeof SET_OPENING_PROJECTION> {
  return {
    type: SET_OPENING_PROJECTION,
    params: { floorId, openingId, projection },
    description: 'Set opening projection',
  }
}

function withProjection(opening: Opening, projection: number | null): Opening {
  const changed = { ...opening }
  if (projection === null) {
    delete changed.projection
  } else {
    changed.projection = projection
  }
  return changed
}

export const setOpeningProjectionHandler: CommandHandler<Project, SetOpeningProjectionParams> = {
  apply(state, { floorId, openingId, projection }) {
    const floor = requireFloor(state, floorId)
    requireRule(
      floor.openings.some((opening) => opening.id === openingId),
      'opening/not-on-floor',
      `Opening ${openingId} does not exist on floor ${floorId}`,
    )
    if (projection !== null) assertNonNegativeLength(projection, 'Projection')
    mapTargetFloor(state, floorId, (target) => ({
      ...target,
      openings: target.openings.map((opening) =>
        opening.id === openingId ? withProjection(opening, projection) : opening,
      ),
    }))
  },
}
