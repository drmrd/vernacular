import { describe, expect, it } from 'vitest'

import { moveFurniture } from '../commands/handlers/furniture-commands'
import { setFloorElevation } from '../commands/handlers/project-commands'
import {
  removeRoof,
  roofParametersOf,
  setRoofParameters,
  type RoofParameters,
} from '../commands/handlers/roof-commands'
import { boxRoof } from '../commands/testing/box-roof'
import { projectDispatcher } from '../commands/testing/sample-results'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createWall,
} from '../model/factories'
import type { Roof } from '../model/roof'
import type { Project, Wall } from '../model/types'
import { deriveSceneGraph, type SceneGraph, type WallSceneNode } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

type Command = Parameters<ReturnType<typeof projectDispatcher>['dispatch']>[0]

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const CEILING_HEIGHT_MM = 2438
const ROOM = { widthMm: 4000, depthMm: 3000 }
const ANNEX_WEST_MM = 10_000
const GAZEBO_WEST_MM = 30_000
const GARDEN_Y_MM = 10_000
const STEEP_PITCH = 1
const LOW_PLATE_MM = 2400
/** A roof must have a plate above its floor, so the roof upstairs keeps its plate just above it. */
const PLATE_UPSTAIRS_MM = 10
/** A little higher than the ceiling below, so that the roof upstairs cuts less deep. */
const UPPER_RAISED_MM = 2448
/** High enough that the roof upstairs passes over the walls below. */
const UPPER_CLEAR_MM = 2938
const GROUND_LOWERED_MM = -10
const THICK_WALL_MM = 500
const WALL_MM = 100
const THICKER_WALL_MM = 200

const sidesOf = (room: string): string[] =>
  ['south', 'east', 'north', 'west'].map((side) => `${room}-${side}`)
const nodeIds = (walls: readonly string[]): string[] => walls.map((wall) => `wall:${wall}`)

const HOUSE_WALLS = nodeIds(sidesOf('house'))
const ANNEX_WALLS = nodeIds(sidesOf('annex'))
const GARDEN_WALL = 'wall:garden'

function roomWalls(name: string, west: number): Wall[] {
  const east = west + ROOM.widthMm
  const corners = [
    { x: west, y: 0 },
    { x: east, y: 0 },
    { x: east, y: ROOM.depthMm },
    { x: west, y: ROOM.depthMm },
  ]
  return sidesOf(name).map((id, index) =>
    createWall(corners[index]!, corners[(index + 1) % corners.length]!, { id }),
  )
}

function projectWithFloors(floors: Project['floors']): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors }
}

/**
 * A house and an annex, each under its own roof, a garden wall under no roof, and the roof of a
 * gazebo that is over no wall.
 */
function yard(): Project {
  const sofa = createFurnitureInstance({
    id: 'sofa',
    assetRef: { scope: 'project', contentHash: 'sofac0de' },
    position: { x: 1500, y: 900 },
    footprint: { width: 2000, depth: 900 },
  })
  const garden = createWall(
    { x: 0, y: GARDEN_Y_MM },
    { x: ROOM.widthMm, y: GARDEN_Y_MM },
    { id: 'garden' },
  )
  const ground = createFloor('Ground', {
    id: GROUND,
    walls: [...roomWalls('house', 0), ...roomWalls('annex', ANNEX_WEST_MM), garden],
  })
  const roofs = [
    boxRoof('house-roof', ROOM),
    boxRoof('annex-roof', { ...ROOM, westMm: ANNEX_WEST_MM }),
    boxRoof('gazebo-roof', { ...ROOM, westMm: GAZEBO_WEST_MM }),
  ]
  return projectWithFloors([
    { ...ground, defaultCeilingHeight: CEILING_HEIGHT_MM, furniture: [sofa], roofs },
  ])
}

/** The house under a roof that stands on the floor above, low enough to cut the walls below. */
function houseUnderAnUpstairsRoof(): Project {
  const ground = createFloor('Ground', { id: GROUND, walls: roomWalls('house', 0) })
  const upper = createFloor('Upper', { id: UPPER, elevation: CEILING_HEIGHT_MM })
  return projectWithFloors([
    { ...ground, defaultCeilingHeight: CEILING_HEIGHT_MM },
    { ...upper, roofs: [{ ...boxRoof('upstairs-roof', ROOM), plateHeight: PLATE_UPSTAIRS_MM }] },
  ])
}

/** Walls 100 thick under a roof with its plate line on their outer faces, and a thick garden wall. */
function houseUnderARoofFromItsOuterFaces(): Project {
  const house = roomWalls('house', 0).map((wall) => ({ ...wall, thickness: WALL_MM }))
  const garden = createWall(
    { x: 0, y: GARDEN_Y_MM },
    { x: ROOM.widthMm, y: GARDEN_Y_MM },
    { id: 'garden', thickness: THICK_WALL_MM },
  )
  const outerFaces = {
    westMm: -WALL_MM / 2,
    southMm: -WALL_MM / 2,
    widthMm: ROOM.widthMm + WALL_MM,
    depthMm: ROOM.depthMm + WALL_MM,
  }
  const ground = createFloor('Ground', { id: GROUND, walls: [...house, garden] })
  const roofs = [boxRoof('house-roof', outerFaces)]
  return projectWithFloors([{ ...ground, defaultCeilingHeight: CEILING_HEIGHT_MM, roofs }])
}

function roofOf(project: Project, id: string): Roof {
  const found = project.floors.flatMap((floor) => floor.roofs ?? []).find((roof) => roof.id === id)
  if (found === undefined) throw new Error(`expected the roof ${id} in the project`)
  return found
}

const changedRoof = (project: Project, id: string, change: Partial<RoofParameters>): Command =>
  setRoofParameters(GROUND, id, { ...roofParametersOf(roofOf(project, id)), ...change })

function wallNode(graph: SceneGraph, id: string): WallSceneNode {
  const found = graph.walls.find((wall) => wall.id === id)
  if (found === undefined) throw new Error(`expected the wall node ${id}`)
  return found
}

const cutWalls = (graph: SceneGraph): string[] =>
  graph.walls.filter((wall) => wall.topCut !== undefined).map((wall) => wall.id)

function expectSameWalls(next: SceneGraph, previous: SceneGraph, ids: readonly string[]): void {
  for (const id of ids) expect(wallNode(next, id), id).toBe(wallNode(previous, id))
}

function expectNewCuts(next: SceneGraph, previous: SceneGraph, ids: readonly string[]): void {
  for (const id of ids) {
    expect(wallNode(next, id), id).not.toBe(wallNode(previous, id))
    expect(wallNode(next, id).topCut, id).not.toEqual(wallNode(previous, id).topCut)
  }
}

/** The graph of the project before the command, and from the same deriver the graph after it. */
function around(project: Project, command: (project: Project) => Command) {
  const derive = createSceneGraphDeriver()
  const before = derive(project)
  projectDispatcher(project).dispatch(command(project))
  return { before, after: derive(project), derive }
}

const elementNode = (graph: SceneGraph, kindId: string, id: string) =>
  (graph.elements[kindId] ?? []).find((node) => node.id.endsWith(id))

/** Each edit, and the element whose node it replaces or takes away, as kind and id. */
const EDITS_THAT_LEAVE_EVERY_CUT = [
  {
    after: 'a furniture move',
    edit: () => moveFurniture(GROUND, 'sofa', { x: 2000, y: 1200 }),
    replaced: ['furniture', 'sofa'],
  },
  {
    after: 'a steeper pitch of a roof over no wall',
    edit: (project: Project) => changedRoof(project, 'gazebo-roof', { pitch: STEEP_PITCH }),
    replaced: ['roof', 'gazebo-roof'],
  },
  {
    after: 'the removal of a roof over no wall',
    edit: () => removeRoof(GROUND, 'gazebo-roof'),
    replaced: ['roof', 'gazebo-roof'],
  },
] as const

const EDITS_THAT_CHANGE_THE_CUT_OF_THE_HOUSE: readonly (readonly [
  string,
  (project: Project) => Command,
])[] = [
  ['gets a steeper pitch', (project) => changedRoof(project, 'house-roof', { pitch: STEEP_PITCH })],
  [
    'gets a lower plate',
    (project) => changedRoof(project, 'house-roof', { plateHeight: LOW_PLATE_MM }),
  ],
  ['is removed', () => removeRoof(GROUND, 'house-roof')],
]

describe('a wall node from a warm scene graph deriver while its wall and its cut are the same', () => {
  it('starts from a house and an annex that their roofs cut, beside an uncut garden wall', () => {
    const graph = createSceneGraphDeriver()(yard())

    expect(cutWalls(graph)).toEqual([...HOUSE_WALLS, ...ANNEX_WALLS])
    expect(graph.walls.map((wall) => wall.id)).toContain(GARDEN_WALL)
  })

  it.each(EDITS_THAT_LEAVE_EVERY_CUT)('is the same object after $after', ({ edit, replaced }) => {
    const [kind, id] = replaced

    const { before, after } = around(yard(), edit)

    expect(elementNode(before, kind, id)).toBeDefined()
    expect(elementNode(after, kind, id)).not.toBe(elementNode(before, kind, id))
    expectSameWalls(after, before, [...HOUSE_WALLS, ...ANNEX_WALLS, GARDEN_WALL])
  })

  it('is the same object after its roof is replaced by an equal copy', () => {
    const project = yard()
    const derive = createSceneGraphDeriver()
    const before = derive(project)
    const [ground] = project.floors
    const roofs = (ground!.roofs ?? []).map((roof) => structuredClone(roof))

    const after = derive({ ...project, floors: [{ ...ground!, roofs }] })

    const house = (graph: SceneGraph) => elementNode(graph, 'roof', 'house-roof')
    expect(house(after)).not.toBe(house(before))
    expectSameWalls(after, before, [...HOUSE_WALLS, ...ANNEX_WALLS, GARDEN_WALL])
  })
})

describe('a wall node from a warm scene graph deriver after the roof over its wall', () => {
  it.each(EDITS_THAT_CHANGE_THE_CUT_OF_THE_HOUSE)(
    '%s is a new object with the cut of the pure projection',
    (_name, edit) => {
      const project = yard()

      const { before, after } = around(project, edit)

      expectNewCuts(after, before, HOUSE_WALLS)
      expect(after.walls).toEqual(deriveSceneGraph(project).walls)
    },
  )

  it.each(EDITS_THAT_CHANGE_THE_CUT_OF_THE_HOUSE)(
    '%s leaves the nodes under no changed roof as they were',
    (_name, edit) => {
      const { before, after } = around(yard(), edit)

      expectSameWalls(after, before, [...ANNEX_WALLS, GARDEN_WALL])
    },
  )

  it.each(EDITS_THAT_CHANGE_THE_CUT_OF_THE_HOUSE)(
    '%s keeps its new object on the next derivation',
    (_name, edit) => {
      const project = yard()
      const { after, derive } = around(project, edit)

      expectSameWalls(derive(project), after, HOUSE_WALLS)
    },
  )
})

describe('a wall node from a warm scene graph deriver under a roof on the floor above', () => {
  const moves: readonly (readonly [string, () => Command])[] = [
    ['the floor of the roof is raised', () => setFloorElevation(UPPER, UPPER_RAISED_MM)],
    ['the roof is raised clear of it', () => setFloorElevation(UPPER, UPPER_CLEAR_MM)],
    ['its own floor is lowered', () => setFloorElevation(GROUND, GROUND_LOWERED_MM)],
  ]

  it.each(moves)('is a new object with the cut of the pure projection when %s', (_name, move) => {
    const project = houseUnderAnUpstairsRoof()

    const { before, after } = around(project, move)

    expect(cutWalls(before)).toEqual(HOUSE_WALLS)
    expectNewCuts(after, before, HOUSE_WALLS)
    expect(after.walls).toEqual(deriveSceneGraph(project).walls)
  })
})

describe('a wall node from a warm scene graph deriver after another wall of its floor gets thicker', () => {
  function withAnEastWallOf(thickness: number, project: Project): Project {
    const [ground] = project.floors
    const walls = ground!.walls.map((wall) =>
      wall.id === 'house-east' ? { ...wall, thickness } : wall,
    )
    return { ...project, floors: [{ ...ground!, walls }] }
  }

  it('is a new object with the cut of the pure projection where it meets that wall', () => {
    const project = yard()
    const derive = createSceneGraphDeriver()
    const before = derive(project)
    const thickened = withAnEastWallOf(THICK_WALL_MM, project)

    const after = derive(thickened)

    expectNewCuts(after, before, nodeIds(['house-south', 'house-east', 'house-north']))
    expect(after.walls).toEqual(deriveSceneGraph(thickened).walls)
  })

  it('is the same object where it does not meet that wall, though the miters can be longer', () => {
    const project = yard()
    const derive = createSceneGraphDeriver()
    const before = derive(project)

    const after = derive(withAnEastWallOf(THICK_WALL_MM, project))

    expectSameWalls(after, before, ['wall:house-west', GARDEN_WALL])
  })

  it('is a new object with a cut where only its corner moves out under the eave', () => {
    const project = houseUnderARoofFromItsOuterFaces()
    const derive = createSceneGraphDeriver()
    const before = derive(project)
    const thickened = withAnEastWallOf(THICKER_WALL_MM, project)

    const after = derive(thickened)

    expect(cutWalls(before)).toEqual([])
    expect(cutWalls(after)).toEqual(nodeIds(['house-south', 'house-east', 'house-north']))
    expect(after.walls).toEqual(deriveSceneGraph(thickened).walls)
    expectSameWalls(after, before, ['wall:house-west', GARDEN_WALL])
  })
})
