import type { InstantiatedEntities } from '../../clipboard/clipboard'
import { mapFloors, mapIds } from '../../elements/project-slices'
import { rotatePoint } from '../../geometry/point'
import { pathEnd, pathStart, wallPath } from '../../geometry/wall-path'
import type { Bay } from '../../model/bay'
import type { Dimension, Floor, Opening, Point, Project, Wall } from '../../model/types'
import { requireClearOfStored, requireClearWall } from '../../topology/require-clear-wall'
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
  const walls = mapIds(floor.walls, idSet, (wall) => {
    const path = wallPath(wall)
    return { ...wall, start: move(pathStart(path)), end: move(pathEnd(path)) }
  })
  const dimensions = mapIds(floor.dimensions, idSet, (dimension) => ({
    ...dimension,
    start: move(dimension.start),
    end: move(dimension.end),
  }))
  const unmoved = walls === floor.walls && dimensions === floor.dimensions
  return unmoved ? floor : { ...floor, walls, dimensions }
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
    const turned = mapFloors(state, (floor) =>
      transformFloorEntities(floor, idSet, (point) =>
        rotatePoint(point, params.pivot, params.radians),
      ),
    )
    if (turned !== state) state.floors = turned.floors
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

/**
 * The pasted openings keep clear of what the floor held before the paste. Among themselves only their
 * stored places count, so a wall too short for its openings can be pasted. No rule refuses a pasted
 * bay or lets it block a pasted opening: derivation sets aside one that does not fit on its new wall.
 */
function withPasted(floor: Floor, pasted: PasteEntitiesParams): Floor {
  const withWalls = { ...floor, walls: [...floor.walls, ...pasted.walls] }
  for (const opening of pasted.openings) {
    requireClearWall(opening, withWalls)
    requireClearOfStored(opening, pasted.openings)
  }
  return {
    ...withWalls,
    openings: [...floor.openings, ...pasted.openings.map(withoutEntranceMark)],
    dimensions: [...floor.dimensions, ...pasted.dimensions],
    ...(pasted.bays && { bays: [...(floor.bays ?? []), ...pasted.bays] }),
  }
}

const pasteEntitiesHandler: CommandHandler<Project, PasteEntitiesParams> = {
  apply(state, params) {
    mapTargetFloor(state, params.floorId, (floor) => withPasted(floor, params))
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
