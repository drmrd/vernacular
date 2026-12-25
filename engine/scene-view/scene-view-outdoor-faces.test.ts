import { describe, expect, it } from 'vitest'

import {
  addWall,
  createSceneGraphDeriver,
  roomTarget,
  setRoomName,
  setRoomPurpose,
  type Floor,
  type Point,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
} from '../../core/bay/bay-house-test-support'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import { paintOn, STORY } from '../scene/outdoor-wall-faces-test-support'
import { drawnAt, lookOf } from '../scene/room-band-wall-face-test-support'
import type { Sight } from '../scene/room-slab-band-test-support'
import { builtObjects, floorGroupOf, inputOf, viewWith } from './scene-view-test-support'

// The house is 8000 by 6000 mm, with its south west corner at the origin.
const EAST_MM = 8000
const NORTH_MM = 6000
const YARD_NORTH_MM = 9000
const PORCH_EAST_MM = 10_000
const EYE_MM = 1300
/** The color of the story entry that `paintOn` stores. */
const CLADDING = '#225588'
const PAINT = paintOn(STORY)

const sight = (from: Point, to: Point): Sight => ({ from, to })

/** A story on screen with a story cladding, drawn again after each command. */
function onScreen(floor: Floor) {
  const project = houseProject(floor)
  const derive = createSceneGraphDeriver()
  const view = viewWith()
  const show = () => {
    const graph = derive(project)
    view.update(inputOf(graph, { paint: PAINT }))
    view.root.updateMatrixWorld(true)
    return graph
  }
  const isClad = (look: Sight) =>
    lookOf(drawnAt(view.root, look, EYE_MM).material).color === CLADDING
  return { view, show, graph: show(), dispatcher: projectDispatcher(project), isClad }
}

type Graph = ReturnType<typeof onScreen>['graph']

function roomsOf(graph: Graph) {
  return graph.planGeometry![0]!.rooms
}

function expectTheSameWallNodes(after: Graph, before: Graph) {
  expect(after.walls).toHaveLength(before.walls.length)
  after.walls.forEach((wall, index) => expect(wall).toBe(before.walls[index]))
}

const SIDES_OF_THE_HOUSE = [
  {
    wall: 'south',
    outside: sight({ x: 1000, y: -2000 }, { x: 1000, y: 0 }),
    inside: sight({ x: 1000, y: 2000 }, { x: 1000, y: 0 }),
  },
  {
    wall: 'east',
    outside: sight({ x: 10_000, y: 1000 }, { x: EAST_MM, y: 1000 }),
    inside: sight({ x: 6000, y: 1000 }, { x: EAST_MM, y: 1000 }),
  },
  {
    wall: 'north',
    outside: sight({ x: 1000, y: 8000 }, { x: 1000, y: NORTH_MM }),
    inside: sight({ x: 1000, y: 4000 }, { x: 1000, y: NORTH_MM }),
  },
  {
    wall: 'west',
    outside: sight({ x: -2000, y: 1000 }, { x: 0, y: 1000 }),
    inside: sight({ x: 2000, y: 1000 }, { x: 0, y: 1000 }),
  },
]

describe('a story with a story cladding in the 3D view', () => {
  it.each(SIDES_OF_THE_HOUSE)(
    'draws it on the outdoor face of the $wall wall, and not on the room face',
    ({ outside, inside }) => {
      const { isClad } = onScreen(houseFloor())

      expect(isClad(outside), 'outdoor face').toBe(true)
      expect(isClad(inside), 'room face').toBe(false)
    },
  )
})

/** The house with three more walls that close a yard against its north wall. */
function houseAndYard(): Floor {
  const northEast = { x: EAST_MM, y: YARD_NORTH_MM }
  const northWest = { x: 0, y: YARD_NORTH_MM }
  const walls = [
    ...houseWalls(),
    houseWall('yard-east', { x: EAST_MM, y: NORTH_MM }, northEast),
    houseWall('yard-north', northEast, northWest),
    houseWall('yard-west', northWest, { x: 0, y: NORTH_MM }),
  ]
  return houseFloor([], { walls })
}

/** From inside the yard onto the north wall of the house. */
const HOUSE_WALL_FROM_THE_YARD = sight({ x: 4000, y: 7500 }, { x: 4000, y: NORTH_MM })

describe('a change of the purpose of a yard beside a clad house', () => {
  it('clads the house wall along a courtyard, and takes the cladding off again', () => {
    const { graph, show, dispatcher, isClad } = onScreen(houseAndYard())
    const yard = roomsOf(graph).find((room) => room.polygon.some(({ y }) => y > NORTH_MM))!
    const target = roomTarget(yard)
    expect(isClad(HOUSE_WALL_FROM_THE_YARD), 'with no purpose').toBe(false)

    dispatcher.dispatch(setRoomPurpose(target, 'courtyard'))
    const courtyard = show()

    expectTheSameWallNodes(courtyard, graph)
    expect(isClad(HOUSE_WALL_FROM_THE_YARD), 'as a courtyard').toBe(true)

    dispatcher.dispatch(setRoomPurpose(target, undefined))
    const roofed = show()

    expectTheSameWallNodes(roofed, graph)
    expect(isClad(HOUSE_WALL_FROM_THE_YARD), 'with no purpose again').toBe(false)
  })
})

/** A look from x 10000 onto the east wall of the house, or from x 9000 inside a room built there. */
const ontoTheEastWall = (fromX: number, y: number) => sight({ x: fromX, y }, { x: EAST_MM, y })

describe('a room added against the outside of a clad wall', () => {
  it('takes the cladding off the covered stretch, and leaves it beside the room', () => {
    const { show, dispatcher, isClad } = onScreen(houseFloor())
    const covered = ontoTheEastWall(9000, 2500)
    expect(isClad(covered), 'before the room').toBe(true)

    const corners = [
      { x: EAST_MM, y: 1500 },
      { x: PORCH_EAST_MM, y: 1500 },
      { x: PORCH_EAST_MM, y: 3500 },
      { x: EAST_MM, y: 3500 },
    ]
    for (const [index, start] of corners.slice(0, -1).entries()) {
      dispatcher.dispatch(addWall('ground', start, corners[index + 1]!))
    }
    show()

    expect(isClad(covered), 'covered stretch').toBe(false)
    expect(isClad(ontoTheEastWall(PORCH_EAST_MM, 700)), 'south of the room').toBe(true)
    expect(isClad(ontoTheEastWall(PORCH_EAST_MM, 5300)), 'north of the room').toBe(true)
  })
})

describe('a change of a room name under a story cladding', () => {
  it('keeps the wall group and its meshes', () => {
    const { view, graph, show, dispatcher } = onScreen(houseFloor())
    const wallMeshes = () =>
      builtObjects(floorGroupOf(view.root, 'ground')).filter(
        (object) => object.userData.element.kind === 'wall',
      )
    const before = wallMeshes()
    const group = before[0]!.parent

    dispatcher.dispatch(setRoomName(roomTarget(roomsOf(graph)[0]!), 'Parlor'))
    const renamed = show()

    expect(renamed.planGeometry![0]).not.toBe(graph.planGeometry![0])
    const after = wallMeshes()
    expect(after).toHaveLength(before.length)
    after.forEach((mesh, index) => {
      expect(mesh).toBe(before[index])
      expect(mesh.parent).toBe(group)
    })
  })
})
