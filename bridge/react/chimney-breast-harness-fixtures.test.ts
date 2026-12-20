import { describe, expect, it } from 'vitest'
import {
  polygonArea,
  type ChimneySceneNode,
  type PlanRegion,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
} from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'

const STACK_SIDE_MM = 610
const HALF_STACK_MM = STACK_SIDE_MM / 2
const CENTER_STACK: Point = { x: 3000, y: 2000 }
const AREA_TOLERANCE_MM2 = 1
const POINT_TOLERANCE_MM = 0.01

function fixture(): SceneGraph {
  const scenes = HARNESS_FIXTURES as Record<string, SceneGraph | undefined>
  const scene = scenes['chimney-breasts']
  if (scene === undefined) throw new Error('the harness has no chimney-breasts scene')
  return scene
}

function theRoom(): RoomSceneNode {
  const { rooms } = fixture()
  expect(rooms).toHaveLength(1)
  return rooms[0] as RoomSceneNode
}

function theStacks(): ChimneySceneNode[] {
  return (fixture().elements.chimney ?? []) as ChimneySceneNode[]
}

/** A hole runs clockwise, so its signed area is already negative. */
function regionArea({ outline, holes }: PlanRegion): number {
  return [outline, ...holes].reduce((sum, ring) => sum + polygonArea(ring), 0)
}

function boundsOf(points: readonly Point[]): { min: Point; max: Point } {
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    min: { x: Math.min(...xs), y: Math.min(...ys) },
    max: { x: Math.max(...xs), y: Math.max(...ys) },
  }
}

function hasCorner(ring: readonly Point[], corner: Point): boolean {
  return ring.some(
    (point) =>
      Math.abs(point.x - corner.x) <= POINT_TOLERANCE_MM &&
      Math.abs(point.y - corner.y) <= POINT_TOLERANCE_MM,
  )
}

describe('the chimney-breasts fixture of the scene harness', () => {
  it('holds two square stacks, one at the middle of the room and one flush against its north wall', () => {
    const stacks = theStacks().map((node) => boundsOf(node.corners))
    const clear = boundsOf(theRoom().clearPolygon)

    expect(stacks).toHaveLength(2)
    for (const { min, max } of stacks) {
      expect(max.x - min.x).toBeCloseTo(STACK_SIDE_MM, 2)
      expect(max.y - min.y).toBeCloseTo(STACK_SIDE_MM, 2)
    }
    const center = stacks.find(({ min }) => Math.abs(min.x + HALF_STACK_MM - CENTER_STACK.x) < 1)
    const flush = stacks.find(({ max }) => Math.abs(max.y - clear.max.y) < POINT_TOLERANCE_MM)
    expect(center?.min.y).toBeCloseTo(CENTER_STACK.y - HALF_STACK_MM, 2)
    expect(flush).toBeDefined()
    expect(flush).not.toBe(center)
  })

  it('has no roof, so the stacks stand free of one', () => {
    expect(fixture().elements.roof ?? []).toEqual([])
  })

  it('cuts the clear region of its one room into one piece with one hole', () => {
    const { cut } = theRoom()

    expect(cut?.clear).toHaveLength(1)
    expect(cut?.clear[0]?.holes).toHaveLength(1)
  })

  it('puts the hole at the middle stack, on its four corners', () => {
    const hole = theRoom().cut?.clear[0]?.holes[0] ?? []
    const corners: Point[] = [
      { x: CENTER_STACK.x - HALF_STACK_MM, y: CENTER_STACK.y - HALF_STACK_MM },
      { x: CENTER_STACK.x + HALF_STACK_MM, y: CENTER_STACK.y - HALF_STACK_MM },
      { x: CENTER_STACK.x + HALF_STACK_MM, y: CENTER_STACK.y + HALF_STACK_MM },
      { x: CENTER_STACK.x - HALF_STACK_MM, y: CENTER_STACK.y + HALF_STACK_MM },
    ]

    expect(hole).toHaveLength(corners.length)
    for (const corner of corners) expect(hasCorner(hole, corner)).toBe(true)
  })

  it('notches the outline of the piece at the north wall where the flush stack stands', () => {
    const room = theRoom()
    const outline = room.cut?.clear[0]?.outline ?? []
    const northFace = boundsOf(room.clearPolygon).max.y
    const notchDepth = northFace - STACK_SIDE_MM

    expect(outline.length).toBeGreaterThan(room.clearPolygon.length)
    expect(hasCorner(outline, { x: CENTER_STACK.x - HALF_STACK_MM, y: notchDepth })).toBe(true)
    expect(hasCorner(outline, { x: CENTER_STACK.x + HALF_STACK_MM, y: notchDepth })).toBe(true)
    expect(outline.some((point) => point.y === northFace && point.x === CENTER_STACK.x)).toBe(false)
  })

  it('has an area equal to the clear region less both stacks', () => {
    const room = theRoom()
    const clear = boundsOf(room.clearPolygon)
    const uncutArea = (clear.max.x - clear.min.x) * (clear.max.y - clear.min.y)
    const expected = uncutArea - 2 * STACK_SIDE_MM * STACK_SIDE_MM

    expect(room.area).toBeCloseTo(expected, 0)
    expect(
      Math.abs((room.cut?.clear ?? []).reduce((sum, r) => sum + regionArea(r), 0) - expected),
    ).toBeLessThan(AREA_TOLERANCE_MM2)
  })
})
