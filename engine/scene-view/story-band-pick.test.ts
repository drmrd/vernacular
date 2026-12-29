import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  deriveSceneGraph,
  exteriorRegionRef,
  roomSurfaceRef,
  type Project,
  type RoomSceneNode,
  type SurfaceRef,
} from '../../core'
import { roomTarget, setRoomCustomPolygon } from '../../core/commands/handlers/room-commands'
import { projectDispatcher } from '../../core/commands/testing/sample-results'
import {
  ONE_ROOM,
  TWO_ROOMS,
  houseUnder,
  upperRoomAt,
  upperStory,
  type UpperLine,
} from '../../core/scene/outer-wall-faces-test-support'
import { projectOf, roomAt, stackAt } from '../../core/scene/room-cut-test-support'
import { LOWER, WIDE, loop, lower } from '../../core/scene/sides-over-ceiling-test-support'
import { enrollNearWallTargets } from '../scene/near-wall-transparency-enrollment'
import { updateNearWallTransparency } from '../scene/near-wall-transparency'
import { isFaded } from '../scene/near-wall-transparency-test-support'
import { pickedNames } from '../scene/pick-names-test-support'
import {
  ABOVE_THE_FLOOR_MM,
  FACET_SIGHTS,
  FACET_WALL_IDS,
  IN_THE_BAND_MM,
  IN_THE_ORIEL_BAND_MM,
  SIDES_OF_ONE_ROOM,
  TWO_WALLS_IN_LINE,
  drawnAt,
  fromMinusX,
  fromMinusY,
  houseWithOriel,
  sceneOfHouse,
} from '../scene/room-band-wall-face-test-support'
import { bandPickOf, level, type Sight } from '../scene/room-slab-band-test-support'

// The band between two stories is the foot of the wall above it: a click on it is a click on
// that wall face.

const IN_THE_LOWEST_SLAB_MM = -100
const MIDDLE = { x: 500, y: 500 }
const NOTHING = { element: null, surface: null }

const pickAt = (root: THREE.Object3D, sight: Sight, height: number) =>
  pickedNames(level(sight, height), root)

/** Checks that a click on the band picks the wall above and that face of it, as a click on it does. */
function expectBandToPickTheWall(root: THREE.Object3D, sight: Sight, face: SurfaceRef) {
  const above = pickAt(root, sight, ABOVE_THE_FLOOR_MM)
  const where = `from ${sight.from.x}, ${sight.from.y}`

  expect(above.surface, where).toEqual(face)
  expect(above.element, where).toEqual({
    kind: 'wall',
    id: face.kind === 'wall-face' && face.wallId,
  })
  expect(pickAt(root, sight, IN_THE_BAND_MM), where).toEqual(above)
}

const meshAt = (root: THREE.Object3D, sight: Sight, height = IN_THE_BAND_MM) =>
  drawnAt(root, sight, height).mesh

describe('a click on the band of an upper room', () => {
  const house = houseUnder(ONE_ROOM)

  it.each(SIDES_OF_ONE_ROOM)('picks $wall and its outer face below it', ({ wall, sights }) => {
    const { root } = sceneOfHouse(house)

    for (const sight of sights)
      expectBandToPickTheWall(root, sight, exteriorRegionRef(wall, 'right'))
  })

  it('picks the wall on a side that stands over the ceiling below', () => {
    const { graph, root } = sceneOfHouse(house)

    expect(upperRoomAt(graph, MIDDLE).sidesOverCeiling).toBeDefined()
    expectBandToPickTheWall(
      root,
      SIDES_OF_ONE_ROOM[1]!.sights[0],
      exteriorRegionRef('upper-1', 'right'),
    )
  })

  it.each([
    ['the first', 750, exteriorRegionRef('upper-0', 'right')],
    ['the one drawn backward', 2250, exteriorRegionRef('upper-1', 'left')],
  ])('picks, of two walls in line, %s where it stands', (_name, x, face) => {
    const { root } = sceneOfHouse(houseUnder(TWO_WALLS_IN_LINE))

    expectBandToPickTheWall(root, fromMinusY(x), face)
  })
})

describe('the meshes of the band', () => {
  it('are one for each wall, all along its side', () => {
    const { root } = sceneOfHouse(houseUnder(ONE_ROOM))

    const sides = SIDES_OF_ONE_ROOM.map(({ sights }) => sights.map((sight) => meshAt(root, sight)))

    for (const [first, second] of sides) expect(second).toBe(first)
    expect(new Set(sides.flat()).size).toBe(SIDES_OF_ONE_ROOM.length)
  })

  it('are apart for two walls in line', () => {
    const { root } = sceneOfHouse(houseUnder(TWO_WALLS_IN_LINE))

    expect(meshAt(root, fromMinusY(2250))).not.toBe(meshAt(root, fromMinusY(750)))
  })
})

const STACK_ACROSS_THE_FIRST_WALL = { ...stackAt({ x: 1500, y: 0 }), baseFloorId: LOWER }

describe('the band of a wall that a chimney cuts in two', () => {
  const house = projectOf([lower(WIDE), upperStory(ONE_ROOM)], [STACK_ACROSS_THE_FIRST_WALL])

  it('picks the wall on both sides of the chimney, in one mesh of its own', () => {
    const { graph, root } = sceneOfHouse(house)

    expect(upperRoomAt(graph, MIDDLE).cut).toBeDefined()
    for (const x of [750, 2500]) {
      expectBandToPickTheWall(root, fromMinusY(x), exteriorRegionRef('upper-0', 'right'))
    }
    expect(meshAt(root, fromMinusY(2500))).toBe(meshAt(root, fromMinusY(750)))
    expect(meshAt(root, fromMinusX(1500))).not.toBe(meshAt(root, fromMinusY(750)))
  })
})

describe('the band of two upper rooms side by side', () => {
  const house = houseUnder(TWO_ROOMS)

  it.each([750, 4500])('picks the wall that runs past both rooms at x %i', (x) => {
    const { root } = sceneOfHouse(house)

    expectBandToPickTheWall(root, fromMinusY(x), exteriorRegionRef('upper-0', 'right'))
  })

  it('has nothing along the side that the rooms share', () => {
    const { root } = sceneOfHouse(house)
    const west = { x: 2000, y: 1500 }
    const east = { x: 4000, y: 1500 }

    for (const sight of [
      { from: west, to: east },
      { from: east, to: west },
    ]) {
      expect(pickAt(root, sight, IN_THE_BAND_MM)).toEqual(NOTHING)
    }
  })
})

describe('the band of a room inside an upper room', () => {
  const ring = loop({ x: 2000, y: 2000 }, { x: 4000, y: 4000 })
  const house = houseUnder([...loop({ x: 0, y: 0 }, { x: 6000, y: 6000 }), ...ring])

  it('is not there, since the rooms share every side of it', () => {
    const { root } = sceneOfHouse(house)
    const sight = { from: { x: 1000, y: 3000 }, to: { x: 3000, y: 3000 } }

    expect(pickAt(root, sight, IN_THE_BAND_MM)).toEqual(NOTHING)
  })
})

describe('the band under the bay of an upper story', () => {
  it.each(FACET_SIGHTS)('picks the bay and the outdoor face of $facet', ({ sight }) => {
    const { root } = sceneOfHouse(houseWithOriel())

    const above = pickAt(root, sight, ABOVE_THE_FLOOR_MM)

    expect(above.element).toEqual({ kind: 'bay', id: 'bay-1' })
    expect(FACET_WALL_IDS).toContain(above.surface?.kind === 'wall-face' && above.surface.wallId)
    expect(above.surface).toMatchObject({ kind: 'wall-face', region: 'exterior' })
    expect(pickAt(root, sight, IN_THE_ORIEL_BAND_MM)).toEqual(above)
  })

  it('keeps the wall that the bay opens in as one mesh on both sides of the opening', () => {
    const { root } = sceneOfHouse(houseWithOriel())
    const meshes = [fromMinusY(1000), fromMinusY(7000), fromMinusX(3000)].map((sight) =>
      meshAt(root, sight, IN_THE_ORIEL_BAND_MM),
    )

    expect(meshes[1]).toBe(meshes[0])
    expect(meshes[2]).not.toBe(meshes[0])
  })
})

describe('the near-wall fade over the band', () => {
  const OUTSIDE_THE_FIRST_WALL = { x: 1500, z: 8000 }

  it('takes the wall above and leaves the band solid, so a click still picks the wall', () => {
    const { graph, root } = sceneOfHouse(houseUnder(ONE_ROOM))
    const sight = fromMinusY(1500)
    const wall = meshAt(root, sight, ABOVE_THE_FLOOR_MM)
    const band = meshAt(root, sight)
    const above = pickAt(root, sight, ABOVE_THE_FLOOR_MM)

    updateNearWallTransparency(enrollNearWallTargets(root, graph), OUTSIDE_THE_FIRST_WALL)

    expect(isFaded(wall)).toBe(true)
    expect(isFaded(band)).toBe(false)
    expect(pickAt(root, sight, IN_THE_BAND_MM)).toEqual(above)
  })
})

function expectTheRoom(project: Project, room: RoomSceneNode, sights: readonly Sight[]) {
  const { root } = sceneOfHouse(project)
  for (const sight of sights) {
    expect(pickAt(root, sight, IN_THE_BAND_MM), `from ${sight.from.x}`).toEqual(bandPickOf(room))
  }
}

const roomOf = (project: Project, x = MIDDLE.x) =>
  upperRoomAt(deriveSceneGraph(project), { x, y: MIDDLE.y })

describe('the parts of the band with no wall face behind them', () => {
  it('pick the room at the step between two thicknesses of one side', () => {
    const lines: UpperLine[] = [[0, 0, 1500, 0], [1500, 0, 3000, 0, 400], ...ONE_ROOM.slice(1)]
    const house = houseUnder(lines)
    const ontoTheStep = { from: { x: 500, y: -150 }, to: { x: 1500, y: -150 } }

    expectTheRoom(house, roomOf(house), [ontoTheStep])
  })

  it('pick the room along the piece of a partition center line past the thinner wall', () => {
    const lines: UpperLine[] = [
      [0, 0, 3000, 0],
      [3000, 0, 6000, 0, 400],
      [6000, 0, 6000, 3000],
      [6000, 3000, 0, 3000],
      [0, 3000, 0, 0],
      [3000, 0, 3000, 3000],
    ]
    const house = houseUnder(lines)
    const ontoThePiece = { from: { x: 2500, y: -150 }, to: { x: 3000, y: -150 } }

    expectTheRoom(house, roomOf(house, 4500), [ontoThePiece])
  })

  it('pick the room all round a custom outline, even one drawn on the wall faces', () => {
    const house = houseUnder(ONE_ROOM)
    projectDispatcher(house).dispatch(
      setRoomCustomPolygon(roomTarget(roomOf(house)), [
        { x: -100, y: -100 },
        { x: 3100, y: -100 },
        { x: 3100, y: 3100 },
        { x: -100, y: 3100 },
      ]),
    )

    expectTheRoom(house, roomOf(house), [fromMinusY(1500), fromMinusX(1500)])
  })
})

describe('the sides of the lowest slab of the house', () => {
  it('still pick the floor', () => {
    const { graph, root } = sceneOfHouse(houseUnder(ONE_ROOM))

    const picked = pickAt(root, fromMinusY(1500), IN_THE_LOWEST_SLAB_MM)

    expect(picked.surface).toEqual(roomSurfaceRef('room-floor', roomAt(graph, LOWER, MIDDLE)))
  })
})
