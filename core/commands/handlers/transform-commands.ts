import type { InstantiatedEntities } from '../../clipboard/clipboard'
import { rotatePoint } from '../../geometry/point'
import { pathEnd, pathStart, wallPath } from '../../geometry/wall-path'
import type { Bay } from '../../model/bay'
import type { Dimension, Floor, Opening, Point, Project, Wall } from '../../model/types'
import { requireClearWall } from '../../topology/require-clear-wall'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { withoutEntranceMark } from '../entrance-rule'
import { mapTargetFloor } from './map-target-floor'

// Moves the start/end of every wall and dimension whose id is in `idSet` through `move`,
// leaving openings and every unselected entity reference-equal so dirty tracking stays
// entity-keyed. A floor that holds none of them is returned as it is.
function transformFloorEntities(
  floor: Floor,
  idSet: ReadonlySet<string>,
  move: (point: Point) => Point,
): Floor {
  const isSelected = ({ id }: Wall | Dimension): boolean => idSet.has(id)
  if (!floor.walls.some(isSelected) && !floor.dimensions.some(isSelected)) return floor
  return {
    ...floor,
    walls: floor.walls.map((wall) => {
      if (!idSet.has(wall.id)) return wall
      const path = wallPath(wall)
      return { ...wall, start: move(pathStart(path)), end: move(pathEnd(path)) }
    }),
    dimensions: floor.dimensions.map((dimension) =>
      idSet.has(dimension.id)
        ? { ...dimension, start: move(dimension.start), end: move(dimension.end) }
        : dimension,
    ),
  }
}

export const ROTATE_ENTITIES = 'floor/rotate-entities'
export const PASTE_ENTITIES = 'floor/paste-entities'

export interface RotateEntitiesParams {
  entityIds: string[]
  pivot: Point
  radians: number
}

export interface PasteEntitiesParams {
  floorId: string
  walls: Wall[]
  openings: Opening[]
  dimensions: Dimension[]
  bays?: Bay[]
}

export function rotateEntities(
  entityIds: string[],
  pivot: Point,
  radians: number,
): CommandOf<TransformCommands, typeof ROTATE_ENTITIES> {
  return {
    type: ROTATE_ENTITIES,
    params: { entityIds, pivot, radians },
    description: 'Rotate',
  }
}

const rotateEntitiesHandler: CommandHandler<Project, RotateEntitiesParams> = {
  apply(state, params) {
    const idSet = new Set(params.entityIds)
    state.floors = state.floors.map((floor) =>
      transformFloorEntities(floor, idSet, (point) =>
        rotatePoint(point, params.pivot, params.radians),
      ),
    )
  },
}

export function pasteEntities(
  floorId: string,
  entities: InstantiatedEntities,
): CommandOf<TransformCommands, typeof PASTE_ENTITIES> {
  // The parameters hold the entities with their new ids, so that the command gives the same document
  // on every copy of a document it is applied to, as addWall does.
  return {
    type: PASTE_ENTITIES,
    params: {
      floorId,
      walls: entities.walls,
      openings: entities.openings,
      dimensions: entities.dimensions,
      ...(entities.bays && { bays: entities.bays }),
    },
    description: 'Paste',
  }
}

function withPastedOpening(floor: Floor, opening: Opening): Floor {
  requireClearWall(opening, floor)
  return { ...floor, openings: [...floor.openings, withoutEntranceMark(opening)] }
}

// The openings come last, one by one, so each has to keep clear of the pasted bays and of the
// openings pasted before it. No rule refuses a pasted bay: derivation sets aside one that does not
// fit on its new wall.
const pasteEntitiesHandler: CommandHandler<Project, PasteEntitiesParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) =>
      params.openings.reduce(withPastedOpening, {
        ...floor,
        walls: [...floor.walls, ...params.walls],
        dimensions: [...floor.dimensions, ...params.dimensions],
        ...(params.bays && { bays: [...(floor.bays ?? []), ...params.bays] }),
      }),
    )
  },
}

function collectSelectedEndpoints(floor: Floor, idSet: ReadonlySet<string>): Point[] {
  const endpoints: Point[] = []
  for (const wall of floor.walls) {
    if (!idSet.has(wall.id)) continue
    const path = wallPath(wall)
    endpoints.push(pathStart(path), pathEnd(path))
  }
  for (const dimension of floor.dimensions) {
    if (idSet.has(dimension.id)) endpoints.push(dimension.start, dimension.end)
  }
  return endpoints
}

function midpoint(min: number, max: number): number {
  return (min + max) / 2
}

/**
 * Midpoint of the axis-aligned bounding box of every selected wall and dimension
 * endpoint, on whichever floors they stand. Returns the origin when the selection
 * has no measurable geometry.
 */
export function selectionCenter(floors: readonly Floor[], entityIds: Iterable<string>): Point {
  const idSet = new Set(entityIds)
  const endpoints = floors.flatMap((floor) => collectSelectedEndpoints(floor, idSet))
  if (endpoints.length === 0) return { x: 0, y: 0 }
  const xs = endpoints.map((point) => point.x)
  const ys = endpoints.map((point) => point.y)
  return {
    x: midpoint(Math.min(...xs), Math.max(...xs)),
    y: midpoint(Math.min(...ys), Math.max(...ys)),
  }
}

export interface TransformCommands {
  [ROTATE_ENTITIES]: RotateEntitiesParams
  [PASTE_ENTITIES]: PasteEntitiesParams
}

export function registerTransformCommands(
  registry: CommandRegistrar<Project, TransformCommands>,
): void {
  registry.register(ROTATE_ENTITIES, rotateEntitiesHandler)
  registry.register(PASTE_ENTITIES, pasteEntitiesHandler)
}
