import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import { addWall, registerWallCommands, setWallThickness } from '../commands/handlers/wall-commands'
import type { ProjectCommandMap } from '../commands/project-command-map'
import { regionsArea, type PlanRegion } from '../geometry/region-difference'
import { box, sortedCorners, type Box } from '../geometry/testing/region-fixtures'
import type { Chimney, Point, Project, Wall } from '../model/types'
import {
  INNER_PAST_ALL_SIDES,
  INNER_PAST_ONE_SIDE,
  LARGE_OUTER,
  MIDDLE_INNER,
  SMALL_OUTER,
  THICK_MM,
  THIN_MM,
  TWO_INNER_ROOMS_THAT_OVERLAP,
  facesAround,
  innerWalls,
  liesOnFloor,
  outerRoomOf,
  outerWalls,
} from '../topology/room-around-a-room-test-support'
import { GROUND, floorWithWalls, projectOf, stackAt } from './room-cut-test-support'
import { roomHit } from './room-hit'
import { roomFloor, roomLabelAnchor } from './room-label-anchor'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode } from './scene-graph'

const AREA_TOLERANCE_MM2 = 1
const HIT_TOLERANCE_MM = 50

function outerNodeOf(walls: readonly Wall[], stacks: readonly Chimney[] = []): RoomSceneNode {
  const project = projectOf([floorWithWalls(GROUND, 0, [...walls])], stacks)
  return outerRoomOf(deriveSceneGraph(project).rooms)
}

function expectArea(area: number, expected: number): void {
  expect(Math.abs(area - expected)).toBeLessThan(AREA_TOLERANCE_MM2)
}

function wallsAroundMiddle(thickness: number): Wall[] {
  return [...outerWalls(LARGE_OUTER), ...innerWalls(MIDDLE_INNER, thickness)]
}

function drawLoop(dispatcher: Dispatcher<Project, ProjectCommandMap>, bounds: Box): void {
  const corners = box(bounds)
  corners.forEach((start, index) => {
    dispatcher.dispatch(addWall(GROUND, start, corners[(index + 1) % corners.length]!))
  })
}

describe('the area of a room around a room that commands draw', () => {
  it('follows the thickness that the inner walls are given', () => {
    const registry = new CommandRegistry<Project, ProjectCommandMap>()
    registerWallCommands(registry)
    const dispatcher = new Dispatcher(projectOf([floorWithWalls(GROUND, 0, [])]), registry)
    const areaOfOuter = () => outerRoomOf(deriveSceneGraph(dispatcher.committed()).rooms).area

    drawLoop(dispatcher, LARGE_OUTER)
    drawLoop(dispatcher, MIDDLE_INNER)
    expectArea(areaOfOuter(), 47_720_000)

    const drawn = dispatcher.committed().floors[0]!.walls
    for (const wall of drawn.slice(box(LARGE_OUTER).length)) {
      dispatcher.dispatch(setWallThickness(GROUND, wall.id, THICK_MM))
    }
    expectArea(areaOfOuter(), 44_880_896)
  })
})

describe.each([THIN_MM, THICK_MM])(
  'the label of a room around a room with %i mm walls',
  (thickness) => {
    const inner = { minX: 1100, minY: 1100, maxX: 3900, maxY: 2900 }
    const room = outerNodeOf([...outerWalls(SMALL_OUTER), ...innerWalls(inner, thickness)])

    it('lies in the clear outline and outside the faces of the inner walls', () => {
      const anchor = roomLabelAnchor(room)

      expect(room.clearHoles).toHaveLength(1)
      expect(liesOnFloor(anchor, room.clearPolygon, [facesAround(inner, thickness)])).toBe(true)
    })
  },
)

describe('the plan of a room around a room', () => {
  const room = outerNodeOf(wallsAroundMiddle(THICK_MM))
  const inTheOuterHalfOfAnInnerWall: Point = { x: 2300, y: 3500 }

  it('keeps the centerline corners as its hole', () => {
    expect(room.holes?.map(sortedCorners)).toEqual([sortedCorners(box(MIDDLE_INNER))])
  })

  it('takes a click in the outer half of an inner wall for the outer room', () => {
    expect(roomHit.hitTest(room, inTheOuterHalfOfAnInnerWall, HIT_TOLERANCE_MM)).toBe(0)
  })
})

describe('a chimney stack in the ring around an inner room', () => {
  const stack = stackAt({ x: 1000, y: 1000 })
  const room = outerNodeOf(wallsAroundMiddle(THICK_MM), [stack])
  const innerFaces = sortedCorners(facesAround(MIDDLE_INNER, THICK_MM))
  const stackArea = stack.width * stack.depth

  function holeCorners(regions: readonly PlanRegion[] | undefined): Point[][] {
    return (regions ?? []).flatMap(({ holes }) => holes.map(sortedCorners))
  }

  it.each(['clear', 'outer', 'ceiling'] as const)(
    'leaves a %s region that ends at the inner faces',
    (name) => {
      expect(holeCorners(room.cut?.[name])).toContainEqual(innerFaces)
    },
  )

  it('leaves a plan region that ends at the centerline', () => {
    expect(holeCorners(room.cut?.plan)).toContainEqual(sortedCorners(box(MIDDLE_INNER)))
  })

  it('gives the room the area of its clear region', () => {
    expectArea(room.area, 44_880_896 - stackArea)
    expectArea(regionsArea(room.cut?.clear ?? []), room.area)
  })
})

describe.each([
  { name: 'an inner room that passes one side', building: INNER_PAST_ONE_SIDE },
  { name: 'two inner rooms that overlap', building: TWO_INNER_ROOMS_THAT_OVERLAP },
])('the floor of a room around $name', ({ building }) => {
  const room = outerNodeOf(building.walls)

  it('is what the clear outline leaves outside the rings', () => {
    expectArea(room.area, building.floorAreaMm2)
    expectArea(regionsArea(roomFloor(room)), building.floorAreaMm2)
  })

  it('holds the label of the room, in no ring', () => {
    const anchor = roomLabelAnchor(room)

    expect(room.clearHoles).toHaveLength(building.innerFaces.length)
    expect(liesOnFloor(anchor, room.clearPolygon, building.innerFaces)).toBe(true)
  })
})

describe('a room around an inner room that leaves it no floor', () => {
  const room = outerNodeOf(INNER_PAST_ALL_SIDES.walls)

  it('has no floor and no area', () => {
    expect(roomFloor(room)).toEqual([])
    expect(room.area).toBe(0)
  })

  it('keeps its label at the centroid of its centerline', () => {
    expect(roomLabelAnchor(room)).toEqual({ x: 2500, y: 2000 })
  })
})

describe('a chimney stack on the floor of a room around a room that passes one side', () => {
  const size = { width: 600, depth: 600 }
  const stack = stackAt({ x: 4100, y: 2000 }, size)
  const room = outerNodeOf(INNER_PAST_ONE_SIDE.walls, [stack])
  const stackArea = size.width * size.depth
  const { floorAreaMm2, slabAreaMm2 } = INNER_PAST_ONE_SIDE

  it('takes its footprint from the area', () => {
    expectArea(room.area, floorAreaMm2 - stackArea)
  })

  it.each([
    { name: 'clear' as const, area: floorAreaMm2 - stackArea },
    { name: 'outer' as const, area: slabAreaMm2 - stackArea },
    { name: 'ceiling' as const, area: floorAreaMm2 - stackArea },
  ])('leaves a $name region of the floor less the stack', ({ name, area }) => {
    expectArea(regionsArea(room.cut?.[name] ?? []), area)
  })

  it('cuts the room when it stands only in the outer half of an inner wall', () => {
    const inTheWall = stackAt({ x: 3150, y: 2000 }, { width: 200, depth: 200 })
    const cutRoom = outerNodeOf(INNER_PAST_ONE_SIDE.walls, [inTheWall])

    expect(cutRoom.cut).toBeDefined()
    expectArea(cutRoom.area, floorAreaMm2)
  })
})
