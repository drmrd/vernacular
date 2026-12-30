import { describe, expect, it } from 'vitest'
import { deriveSceneGraph } from '../../core'
import type { Point, RoomSceneNode, Wall } from '../../core'
import { GROUND, floorWithWalls, projectOf } from '../../core/scene/room-cut-test-support'
import {
  INNER_PAST_ALL_SIDES,
  INNER_PAST_ONE_SIDE,
  LARGE_OUTER,
  MIDDLE_INNER,
  THICK_MM,
  TWO_INNER_ROOMS_THAT_OVERLAP,
  innerWalls,
  outerRoomOf,
  outerWalls,
} from '../../core/topology/room-around-a-room-test-support'
import {
  ceilingTriangles,
  isCapped,
  slabTopTriangles,
  slabVertexCount,
  trianglesArea,
} from './room-cut-test-support'
import { slabSideFaces } from './room-side-face-test-support'
import { deep } from './room-slab-band-test-support'

const AREA_TOLERANCE_MM2 = 1

function roomNodesOf(walls: readonly Wall[]): RoomSceneNode[] {
  return deriveSceneGraph(projectOf([floorWithWalls(GROUND, 0, [...walls])])).rooms
}

function expectArea(area: number, expected: number): void {
  expect(Math.abs(area - expected)).toBeLessThan(AREA_TOLERANCE_MM2)
}

describe('buildRoomShell for a room around a room with thick walls', () => {
  const rooms = roomNodesOf([...outerWalls(LARGE_OUTER), ...innerWalls(MIDDLE_INNER, THICK_MM)])
  const outer = outerRoomOf(rooms)
  const outerOutlineArea = 8114 * 7114

  it('draws no strip of floor under the inner walls twice', () => {
    const slabs = rooms.map((room) => trianglesArea(slabTopTriangles(room)))

    expect(slabs).toHaveLength(2)
    expectArea(slabs[0]! + slabs[1]!, outerOutlineArea)
  })

  it('ends the ceiling of the outer room at the inner faces', () => {
    const ceiling = ceilingTriangles(outer)

    expectArea(trianglesArea(ceiling), 44_880_896)
    expect(isCapped(ceiling, { x: 2300, y: 3500 })).toBe(false)
  })
})

describe.each([
  { name: 'an inner room that passes one side', building: INNER_PAST_ONE_SIDE },
  { name: 'two inner rooms that overlap', building: TWO_INNER_ROOMS_THAT_OVERLAP },
])('buildRoomShell for a room around $name', ({ building }) => {
  const outer = outerRoomOf(roomNodesOf(building.walls))

  it('caps the ceiling over the floor that is left', () => {
    expectArea(trianglesArea(ceilingTriangles(outer)), building.floorAreaMm2)
  })

  it('caps the slab outside the inner rooms', () => {
    expectArea(trianglesArea(slabTopTriangles(outer)), building.slabAreaMm2)
  })
})

describe('buildRoomShell for a room that an inner room leaves no floor', () => {
  const outer = outerRoomOf(roomNodesOf(INNER_PAST_ALL_SIDES.walls))

  it('builds no slab', () => {
    expect(slabVertexCount(outer)).toBe(0)
  })

  it('builds no ceiling', () => {
    expect(ceilingTriangles(outer)).toEqual([])
  })
})

/** Side faces stand a tenth of a millimeter inside the outline, so whole millimeters match them. */
const rounded = ({ x, y }: Point): Point => ({ x: Math.round(x), y: Math.round(y) })

describe('the sides of an uncut slab of a room around an inner room that passes one side', () => {
  const outer = outerRoomOf(roomNodesOf(INNER_PAST_ONE_SIDE.walls))
  const sides = slabSideFaces(deep(outer)).map(({ start, end }) => [rounded(start), rounded(end)])

  it.each([
    { axis: 'y', at: 895 },
    { axis: 'y', at: 3105 },
    { axis: 'x', at: 3305 },
  ] as const)('are not drawn along the inner face at $axis = $at', ({ axis, at }) => {
    const along = sides.filter((ends) => ends.every((end) => end[axis] === at))

    expect(sides.length).toBeGreaterThan(0)
    expect(along).toEqual([])
  })

  it('leave the outline open where the inner room passes it', () => {
    const west = sides
      .filter((ends) => ends.every(({ x }) => x === -57))
      .map((ends) => ends.map(({ y }) => y).sort((a, b) => a - b))
      .sort((a, b) => a[0]! - b[0]!)

    expect(west).toEqual([
      [-57, 895],
      [3105, 4057],
    ])
  })
})
