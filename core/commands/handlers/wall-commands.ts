import { pathLength, wallPath } from '../../geometry/wall-path'
import { createWall } from '../../model/factories'
import type { Floor, Point, Project, Wall, WallEnd } from '../../model/types'
import {
  requireOwnThickness,
  requireWallLength,
  requireWallThickness,
} from '../../model/wall-rules'
import { uncoveredParts } from '../../topology/uncovered-parts'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { shiftHostedPositions } from './hosted-positions'
import { mapTargetFloor } from './map-target-floor'

export type { WallEnd } from '../../model/types'

export const ADD_WALL = 'floor/add-wall'
export const MOVE_WALL_ENDPOINT = 'floor/move-wall-endpoint'
export const SET_WALL_THICKNESS = 'floor/set-wall-thickness'

export interface AddWallParams {
  floorId: string
  wall: Wall
}

export interface MoveWallEndpointParams {
  floorId: string
  wallId: string
  end: WallEnd
  to: Point
}

export interface SetWallThicknessParams {
  floorId: string
  wallId: string
  thickness: number
}

export interface WallCommands {
  [ADD_WALL]: AddWallParams
  [MOVE_WALL_ENDPOINT]: MoveWallEndpointParams
  [SET_WALL_THICKNESS]: SetWallThicknessParams
}

export function addWall(
  floorId: string,
  start: Point,
  end: Point,
): CommandOf<WallCommands, typeof ADD_WALL> {
  // The wall is built here and not in the handler, so that the command gives the same document, ids
  // included, on every copy of a document it is applied to, as addFloor does.
  return {
    type: ADD_WALL,
    params: { floorId, wall: createWall(start, end) },
    description: 'Draw wall',
  }
}

const addWallHandler: CommandHandler<Project, AddWallParams> = {
  apply(state, { floorId, wall }) {
    requireWallLength(wall)
    const floor = state.floors.find((candidate) => candidate.id === floorId)
    if (floor === undefined) return

    const parts = uncoveredParts(floor.walls, wall)
    if (parts.length === 0) return

    const occupiedIds = new Set(
      [floor.walls, floor.openings, floor.dimensions, floor.underlays, floor.furniture].flatMap(
        (entities) => entities.map(({ id }) => id),
      ),
    )
    let partNumber = 2
    const walls = parts.map((part, index) => {
      if (part === wall) return wall
      if (index === 0) return { ...wall, ...part }

      let id: string
      do {
        id = `${wall.id}-part-${partNumber}`
        partNumber += 1
      } while (occupiedIds.has(id))
      return { ...wall, ...part, id }
    })

    mapTargetFloor(state, floorId, (target) => ({ ...target, walls: [...target.walls, ...walls] }))
  },
}

// eslint-disable-next-line max-params -- floor, wall, which end, and the target point is the natural signature for moving one wall endpoint
export function moveWallEndpoint(
  floorId: string,
  wallId: string,
  end: WallEnd,
  to: Point,
): CommandOf<WallCommands, typeof MOVE_WALL_ENDPOINT> {
  return {
    type: MOVE_WALL_ENDPOINT,
    params: { floorId, wallId, end, to },
    description: 'Move wall endpoint',
  }
}

// A position counts from the start of the wall. When the start moves, the positions change by the
// change of the length, so that doors, windows, and bays keep their distance from the fixed end.
function moveEndOnFloor(floor: Floor, { wallId, end, to }: MoveWallEndpointParams): Floor {
  const wall = floor.walls.find((candidate) => candidate.id === wallId)
  if (wall === undefined) return floor
  const moved = { ...wall, [end]: to }
  requireWallLength(moved)
  const shift = end === 'start' ? pathLength(wallPath(moved)) - pathLength(wallPath(wall)) : 0
  return {
    ...shiftHostedPositions(floor, wallId, shift),
    walls: floor.walls.map((candidate) => (candidate === wall ? moved : candidate)),
  }
}

const moveWallEndpointHandler: CommandHandler<Project, MoveWallEndpointParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => moveEndOnFloor(floor, params))
  },
}

export function setWallThickness(
  floorId: string,
  wallId: string,
  thickness: number,
): CommandOf<WallCommands, typeof SET_WALL_THICKNESS> {
  return {
    type: SET_WALL_THICKNESS,
    params: { floorId, wallId, thickness },
    description: 'Set wall thickness',
  }
}

function withThickness(wall: Wall, thickness: number): Wall {
  requireOwnThickness(wall)
  return { ...wall, thickness }
}

const setWallThicknessHandler: CommandHandler<Project, SetWallThicknessParams> = {
  apply(state, params) {
    requireWallThickness(params.thickness)
    mapTargetFloor(state, params.floorId, (floor) => ({
      ...floor,
      walls: floor.walls.map((wall) =>
        wall.id === params.wallId ? withThickness(wall, params.thickness) : wall,
      ),
    }))
  },
}

export function registerWallCommands(registry: CommandRegistrar<Project, WallCommands>): void {
  registry.register(ADD_WALL, addWallHandler)
  registry.register(MOVE_WALL_ENDPOINT, moveWallEndpointHandler)
  registry.register(SET_WALL_THICKNESS, setWallThicknessHandler)
}
