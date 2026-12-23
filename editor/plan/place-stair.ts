import {
  addStair,
  createStair,
  floorAboveOf,
  type ADD_STAIR,
  type Floor,
  type Point,
  type ProjectCommand,
  type StairConnection,
} from '../../core'

/**
 * Builds the command that drops a default straight stair at `world`, rising from
 * the active floor to the floor directly above it. Returns null when no floor is
 * active or the active floor is already the topmost, because a stair has to span
 * two floors.
 */
export function stairPlacementCommand(
  floors: readonly Floor[],
  activeFloorId: string | null,
  world: Point,
): ProjectCommand<typeof ADD_STAIR> | null {
  const connection = stairConnectionAbove(floors, activeFloorId)
  if (connection === null) {
    return null
  }
  return addStair(createStair({ position: world, connection }))
}

/**
 * Whether a stair started on the active floor has a floor to rise to. The tool rack
 * asks this before offering the stair tool, so a project with nowhere to rise says
 * so on the chip instead of leaving it to a click that places nothing.
 */
export function hasFloorAbove(floors: readonly Floor[], activeFloorId: string | null): boolean {
  return stairConnectionAbove(floors, activeFloorId) !== null
}

function stairConnectionAbove(
  floors: readonly Floor[],
  activeFloorId: string | null,
): StairConnection | null {
  const active = floors.find((floor) => floor.id === activeFloorId)
  if (active === undefined) {
    return null
  }
  const toFloorId = floorAboveOf(floors, active)
  return toFloorId === undefined ? null : { fromFloorId: active.id, toFloorId }
}
