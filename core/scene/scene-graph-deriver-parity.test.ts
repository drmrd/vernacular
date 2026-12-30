import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import {
  registerOpeningCommands,
  setOpeningSillOrLintel,
} from '../commands/handlers/opening-commands'
import type { ProjectCommandMap } from '../commands/project-command-map'
import { createOpening } from '../model/factories'
import type { Floor, Point, Project, Wall } from '../model/types'
import { roomIdFromRecord } from '../topology/room-ids'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import {
  PARLOR_CEILING_HEIGHT_MM,
  PARLOR_NAME,
  createRoomDimension,
  createTracingUnderlay,
  parlorRecord,
  twoStoreyProject,
  withGround,
  withParlorOverride,
} from './scene-graph-parity-fixtures'

const RAISED_FOUNDATION_GRADE_MM = -600
const DAYLIGHT_BASEMENT_GRADE_MM = -1800
const TALLER_PARLOR_CEILING_HEIGHT_MM = 3400
const TALLER_DEFAULT_CEILING_HEIGHT_MM = 3600
const MOVED_SOFA_POSITION = { x: 2500, y: 1100 }
const WIDER_DOOR_WIDTH_MM = 900
const RENAMED_GROUND_ID = 'g2'
const NORTH_WALL_MOVE_MM = 500
const NORTH_WALL_ID = 'w-north'
const EAST_WALL_ID = 'w-east'
const WEST_WALL_ID = 'w-west'
const SOUTH_WALL_ID = 'w-south'
const WINDOW_ID = 'window-1'
const STORED_SILL = { kind: 'stone', height: 150 } as const
const CHANGED_SILL = { kind: 'none' } as const

// Equality alone cannot show that a path sets the room side: both could omit it.
describe('the room side of the door on the wall of a closed room', () => {
  it('is on the positive side in the pure projection', () => {
    const graph = deriveSceneGraph(twoStoreyProject())

    expect(graph.openings.map((opening) => opening.roomSide)).toEqual(['positive'])
  })

  it('is on the positive side in the cold deriver', () => {
    const graph = createSceneGraphDeriver()(twoStoreyProject())

    expect(graph.openings.map((opening) => opening.roomSide)).toEqual(['positive'])
  })
})

// These parity tests compare a fresh deriver with the pure projection, or follow one grade edit.
describe('createSceneGraphDeriver parity with deriveSceneGraph', () => {
  it('derives the same scene graph as the pure projection when a site grade is set', () => {
    const project = { ...twoStoreyProject(), site: { gradeElevation: RAISED_FOUNDATION_GRADE_MM } }

    expect(createSceneGraphDeriver()(project)).toStrictEqual(deriveSceneGraph(project))
  })

  it('derives the same scene graph as the pure projection when no site grade is set', () => {
    const project = twoStoreyProject()

    expect(createSceneGraphDeriver()(project)).toStrictEqual(deriveSceneGraph(project))
  })

  it('follows a site grade edit that keeps every floor reference', () => {
    const project = { ...twoStoreyProject(), site: { gradeElevation: RAISED_FOUNDATION_GRADE_MM } }
    const derive = createSceneGraphDeriver()
    derive(project)

    const regraded = { ...project, site: { gradeElevation: DAYLIGHT_BASEMENT_GRADE_MM } }

    expect(derive(regraded).gradeElevation).toBe(DAYLIGHT_BASEMENT_GRADE_MM)
  })
})

describe('a warm createSceneGraphDeriver after a change of the rooms', () => {
  it('derives the same scene graph as the pure projection when a wall of the room is removed', () => {
    const project = twoStoreyProject()
    const derive = createSceneGraphDeriver()
    derive(project)

    const [ground, ...upperFloors] = project.floors
    const withoutNorth: Floor = {
      ...ground!,
      walls: ground!.walls.filter((wall) => wall.id !== NORTH_WALL_ID),
    }
    const edited = { ...project, floors: [withoutNorth, ...upperFloors] }

    expect(derive(edited)).toStrictEqual(deriveSceneGraph(edited))
  })
})

describe('the scene graph of a project that fills every field', () => {
  const project = { ...twoStoreyProject(), site: { gradeElevation: RAISED_FOUNDATION_GRADE_MM } }

  it('fills every field of the scene graph', () => {
    const entries = Object.entries(deriveSceneGraph(project))

    expect(entries.length).toBeGreaterThan(0)
    for (const [field, value] of entries) {
      if (Array.isArray(value)) {
        expect({ field, count: value.length }).not.toEqual({ field, count: 0 })
      } else if (field === 'elements') {
        expect(Object.keys(value as object).sort()).toEqual([
          'chimney',
          'dimension',
          'furniture',
          'opening',
          'room',
          'stair',
          'underlay',
          'wall',
        ])
      } else {
        expect({ field, type: typeof value }).toEqual({ field, type: 'number' })
      }
    }
  })

  it('applies the room override of the fixture to the room it targets', () => {
    const roomId = roomIdFromRecord(parlorRecord(project).id)
    const room = deriveSceneGraph(project).rooms.find((node) => node.id === roomId)

    expect(room).toMatchObject({ name: PARLOR_NAME, ceilingHeight: PARLOR_CEILING_HEIGHT_MM })
  })

  it('returns the same fields as the pure projection on a cold and on a warm deriver', () => {
    const derive = createSceneGraphDeriver()
    const cold = Object.keys(derive(project)).sort()
    const warm = Object.keys(derive(project)).sort()

    expect(cold).toEqual(Object.keys(deriveSceneGraph(project)).sort())
    expect(warm).toEqual(cold)
  })
})

function moveNorthWithItsNeighborEnds(wall: Wall): Wall {
  const north = (point: Point): Point => ({ x: point.x, y: point.y + NORTH_WALL_MOVE_MM })
  if (wall.id === NORTH_WALL_ID) {
    return { ...wall, start: north(wall.start), end: north(wall.end) }
  }
  if (wall.id === EAST_WALL_ID) {
    return { ...wall, end: north(wall.end) }
  }
  if (wall.id === WEST_WALL_ID) {
    return { ...wall, start: north(wall.start) }
  }
  return wall
}

const EDITS_OF_ONE_KIND: ReadonlyArray<readonly [string, (project: Project) => Project]> = [
  ['a room is renamed', (project) => withParlorOverride(project, { name: 'Morning room' })],
  [
    'the room ceiling height override changes',
    (project) => withParlorOverride(project, { ceilingHeight: TALLER_PARLOR_CEILING_HEIGHT_MM }),
  ],
  [
    'an underlay is added',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        underlays: [...ground.underlays, createTracingUnderlay('u2')],
      })),
  ],
  [
    'an underlay is hidden',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        underlays: ground.underlays.map((underlay) => ({ ...underlay, visible: false })),
      })),
  ],
  [
    'a dimension is added',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        dimensions: [...ground.dimensions, createRoomDimension('d2', true)],
      })),
  ],
  [
    'the sofa moves',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        furniture: ground.furniture.map((item) => ({ ...item, position: MOVED_SOFA_POSITION })),
      })),
  ],
  [
    'the door widens',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        openings: ground.openings.map((opening) => ({ ...opening, width: WIDER_DOOR_WIDTH_MM })),
      })),
  ],
  [
    'the site grade changes',
    (project) => ({ ...project, site: { gradeElevation: DAYLIGHT_BASEMENT_GRADE_MM } }),
  ],
  [
    'a wall takes a construction profile',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        walls: ground.walls.map((wall) =>
          wall.id === SOUTH_WALL_ID
            ? { ...wall, constructionProfile: 'solid-masonry-brick' }
            : wall,
        ),
      })),
  ],
  [
    'a wall moves',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        walls: ground.walls.map(moveNorthWithItsNeighborEnds),
      })),
  ],
  [
    'the floor default ceiling height rises',
    (project) =>
      withGround(project, (ground) => ({
        ...ground,
        defaultCeilingHeight: TALLER_DEFAULT_CEILING_HEIGHT_MM,
      })),
  ],
]

describe('a warm createSceneGraphDeriver after an edit of one kind', () => {
  it.each(EDITS_OF_ONE_KIND)(
    'derives the same scene graph as the pure projection after %s',
    (_name, edit) => {
      const project = twoStoreyProject()
      const derive = createSceneGraphDeriver()
      derive(project)
      const edited = edit(project)

      expect(derive(edited)).toStrictEqual(deriveSceneGraph(edited))
    },
  )
})

describe('a warm createSceneGraphDeriver after the ground floor takes another id', () => {
  it('derives the same scene graph as the pure projection', () => {
    const project = twoStoreyProject()
    const derive = createSceneGraphDeriver()
    derive(project)

    const renamed = withGround(project, (ground) => ({ ...ground, id: RENAMED_GROUND_ID }))
    const edited = {
      ...renamed,
      stairs: project.stairs.map((stair) => ({
        ...stair,
        connection: { ...stair.connection, fromFloorId: RENAMED_GROUND_ID },
      })),
    }

    expect(derive(edited)).toStrictEqual(deriveSceneGraph(edited))
  })
})

function projectWithAStoredSill(): Project {
  const window = createOpening({
    id: WINDOW_ID,
    type: 'double-hung-window',
    hostWallId: SOUTH_WALL_ID,
    position: 2800,
  })
  return withGround(twoStoreyProject(), (ground) => ({
    ...ground,
    openings: [...ground.openings, { ...window, sill: STORED_SILL }],
  }))
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerOpeningCommands(registry)
  return new Dispatcher(project, registry)
}

function windowNodeOf(graph: ReturnType<typeof deriveSceneGraph>) {
  return graph.openings.find((node) => node.id === `opening:${WINDOW_ID}`)
}

describe('createSceneGraphDeriver on a window with a stored sill', () => {
  it('derives the same scene graph as the pure projection, with the sill on the node', () => {
    const project = projectWithAStoredSill()

    const graph = createSceneGraphDeriver()(project)

    expect(windowNodeOf(graph)?.sill).toStrictEqual(STORED_SILL)
    expect(graph).toStrictEqual(deriveSceneGraph(project))
  })

  it('gives a new opening node after a command changes the sill', () => {
    const project = projectWithAStoredSill()
    const derive = createSceneGraphDeriver()
    const before = windowNodeOf(derive(project))

    dispatcherFor(project).dispatch(
      setOpeningSillOrLintel('g', WINDOW_ID, { part: 'sill', value: CHANGED_SILL }),
    )
    const graph = derive(project)

    expect(windowNodeOf(graph)).not.toBe(before)
    expect(windowNodeOf(graph)?.sill).toStrictEqual(CHANGED_SILL)
    expect(graph).toStrictEqual(deriveSceneGraph(project))
  })
})
