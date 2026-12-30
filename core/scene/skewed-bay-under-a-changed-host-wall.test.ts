import { describe, expect, it } from 'vitest'
import { expandBays } from '../bay/bay-expansion'
import {
  HOUSE_FLOOR_ID,
  HOUSE_WALL_THICKNESS_MM,
  houseFloor,
  houseProject,
  houseWithUpperFloor,
  UPPER_FLOOR_ID,
} from '../bay/bay-house-test-support'
import {
  SKEWED_BOX,
  SKEWED_CANTED,
  THIN_SKEWED_BOX,
  UNEQUAL_ANGLE_CANTED,
} from '../bay/bay-two-depths-face-test-support'
import { rotateEntities } from '../commands/handlers/transform-commands'
import { addWall, moveWallEndpoint, setWallThickness } from '../commands/handlers/wall-commands'
import type { ProjectCommand } from '../commands/project-command-map'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { projectOntoPath, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Point, Project, WallEnd } from '../model/types'
import { deriveSceneGraph } from './scene-graph'

const SKEWED_BAYS = [SKEWED_BOX, SKEWED_CANTED, UNEQUAL_ANGLE_CANTED]
const THICK_WALL_MM = 400
const EIGHTH_TURN_RAD = Math.PI / 4
const WALL_IDS = ['south', 'east', 'north', 'west']
const PARTITION_X_MM = 1500
const NORTH_MM = 6000
/** To 50 square millimeters: the front stands at a small angle to the wall. */
const NEAR_AREA_DIGITS = -2

function roomsOn(project: Project, floorId: string) {
  return deriveSceneGraph(project).rooms.filter((room) => room.floorId === floorId)
}

describe.each(SKEWED_BAYS)('$name on an upper floor', ({ bay }) => {
  const upperBay: Bay = { ...bay, hostWallId: 'upper-south' }
  const house = houseWithUpperFloor([upperBay])

  it('grows the room of its floor as it does on the ground floor', () => {
    const [onTheGround] = roomsOn(houseProject(houseFloor([bay])), HOUSE_FLOOR_ID)
    const upstairs = roomsOn(house, UPPER_FLOOR_ID)

    expect(upstairs).toHaveLength(1)
    expect(upstairs[0]?.clearPolygon).toEqual(onTheGround?.clearPolygon)
    expect(upstairs[0]?.outerPolygon).toEqual(onTheGround?.outerPolygon)
  })

  it('gives the same room when it is an oriel on brackets', () => {
    const oriel = houseWithUpperFloor([{ ...upperBay, support: 'bracket' }])

    expect(roomsOn(oriel, UPPER_FLOOR_ID)[0]?.clearPolygon).toEqual(
      roomsOn(house, UPPER_FLOOR_ID)[0]?.clearPolygon,
    )
  })

  it('leaves the rooms of the floor below as they were', () => {
    expect(roomsOn(house, HOUSE_FLOOR_ID)).toEqual(roomsOn(houseWithUpperFloor(), HOUSE_FLOOR_ID))
  })
})

/** The corners of the facets, each as its place along the host wall and its distance from it. */
function cornersOnTheHostWall(project: Project) {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The house has no floor')
  const { walls, placed, setAsideBayIds } = expandBays(floor)
  expect(setAsideBayIds).toEqual([])
  const host = wallPath(placed[0]!.hostWall)
  return walls.map(({ start, end }) =>
    [start, end].map((point) => {
      const { along, offset } = projectOntoPath(host, point)
      return { along: along - placed[0]!.bay.position, offset }
    }),
  )
}

function near(corners: ReturnType<typeof cornersOnTheHostWall>) {
  return corners.map((facet) =>
    facet.map(({ along, offset }) => ({
      along: expect.closeTo(along) as number,
      offset: expect.closeTo(offset) as number,
    })),
  )
}

const movedEnd = (wallId: string, end: WallEnd, to: Point) =>
  moveWallEndpoint(HOUSE_FLOOR_ID, wallId, end, to)

const EDITS: { name: string; commands: () => ProjectCommand[] }[] = [
  {
    name: 'is moved out with the walls that meet it',
    commands: () => [
      movedEnd('south', 'start', { x: 0, y: -500 }),
      movedEnd('south', 'end', { x: 8000, y: -500 }),
      movedEnd('east', 'start', { x: 8000, y: -500 }),
      movedEnd('west', 'end', { x: 0, y: -500 }),
    ],
  },
  {
    name: 'is turned about one end',
    commands: () => [
      movedEnd('south', 'end', { x: 8000, y: -1000 }),
      movedEnd('east', 'start', { x: 8000, y: -1000 }),
    ],
  },
  {
    name: 'is turned with the whole house',
    commands: () => [rotateEntities(WALL_IDS, { x: 0, y: 0 }, EIGHTH_TURN_RAD)],
  },
  {
    name: 'is made thicker',
    commands: () => [setWallThickness(HOUSE_FLOOR_ID, 'south', THICK_WALL_MM)],
  },
  {
    name: 'is split by a partition beside the bay',
    commands: () => [
      addWall(HOUSE_FLOOR_ID, { x: PARTITION_X_MM, y: 0 }, { x: PARTITION_X_MM, y: NORTH_MM }),
    ],
  },
  {
    name: 'is made so short that the bay slides along it',
    commands: () => [
      movedEnd('south', 'end', { x: 3500, y: 0 }),
      movedEnd('east', 'start', { x: 3500, y: 0 }),
      movedEnd('east', 'end', { x: 3500, y: NORTH_MM }),
      movedEnd('north', 'start', { x: 3500, y: NORTH_MM }),
    ],
  },
]

describe.each(SKEWED_BAYS)('$name whose host wall', ({ bay }) => {
  it.each(EDITS)('$name keeps its depths, its angles, and its front', ({ commands }) => {
    const house = houseProject(houseFloor([bay]))
    const dispatcher = dispatcherFor(house)
    const edits = commands()

    for (const command of edits) expect(dispatcher.dispatch(command).status).toBe('applied')

    expect(cornersOnTheHostWall(dispatcher.committed())).toEqual(near(cornersOnTheHostWall(house)))
    edits.forEach(() => dispatcher.undo())
    expect(dispatcher.committed()).toEqual(house)
  })
})

describe('the walls of a skewed bay whose host wall is made thicker', () => {
  function afterThickening(bay: Bay) {
    const dispatcher = dispatcherFor(houseProject(houseFloor([bay])))
    dispatcher.dispatch(setWallThickness(HOUSE_FLOOR_ID, 'south', THICK_WALL_MM))
    return dispatcher.committed()
  }

  function facetThicknesses(project: Project): number[] {
    return expandBays(project.floors[0]!).walls.map(({ thickness }) => thickness)
  }

  it('take the new thickness, and the floor inside the bay gets smaller', () => {
    const before = houseProject(houseFloor([SKEWED_BOX.bay]))
    const after = afterThickening(SKEWED_BOX.bay)

    expect(facetThicknesses(before)).toEqual(Array(3).fill(HOUSE_WALL_THICKNESS_MM))
    expect(facetThicknesses(after)).toEqual(Array(3).fill(THICK_WALL_MM))
    // The faces of the wall and of the front each move in by 125 mm. The room, 7850 mm wide, loses
    // 7850 x 125. The bay keeps its mean depth of 612.5 mm and loses 250 mm of its width.
    const lost = 7850 * 125 + 612.5 * 250
    const [roomBefore] = roomsOn(before, HOUSE_FLOOR_ID)
    const [roomAfter] = roomsOn(after, HOUSE_FLOOR_ID)
    expect(roomBefore!.area - roomAfter!.area).toBeCloseTo(lost, NEAR_AREA_DIGITS)
  })

  it('keep a thickness of their own', () => {
    const { bay } = THIN_SKEWED_BOX

    expect(facetThicknesses(afterThickening(bay))).toEqual(Array(3).fill(bay.wallThickness))
  })
})

describe('a partition that splits the host wall beside a skewed bay', () => {
  it('makes two rooms, and the bay belongs to the one behind it', () => {
    const house = houseProject(houseFloor([SKEWED_BOX.bay]))
    const dispatcher = dispatcherFor(house)

    dispatcher.dispatch(
      addWall(HOUSE_FLOOR_ID, { x: PARTITION_X_MM, y: 0 }, { x: PARTITION_X_MM, y: NORTH_MM }),
    )

    const reaches = roomsOn(dispatcher.committed(), HOUSE_FLOOR_ID).map(({ clearPolygon }) =>
      clearPolygon.some(({ y }) => y < 0),
    )
    expect([...reaches].sort()).toEqual([false, true])
  })
})
