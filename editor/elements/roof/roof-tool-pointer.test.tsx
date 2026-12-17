import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elementKey, ROOF_KIND_ID, type Point } from '../../../core'
import { axisRectangle, inMillimeters, roofCorners } from './roof-tool-plan-test-support'
import {
  armRoofTool,
  EAST_MM,
  mountRoofTool,
  NORTH_MM,
  planNotice,
  turned,
  turnedRectangleWalls,
  WALL_THICKNESS_MM,
} from './roof-tool-test-support'

const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const VICTORIAN_PITCH = 0.75
const VICTORIAN_OVERHANG_MM = 400
const SIDE_ANGLE_DEGREES = 30
const NEAR_MM = 50
const ROUNDING_MM = 1
const SOUTH_FACE_MM = -HALF_WALL_MM
const NO_FIT = 'No roof fits that rectangle'

const SOUTHWEST: Point = { x: -HALF_WALL_MM, y: -HALF_WALL_MM }
const NORTHEAST: Point = { x: EAST_MM + HALF_WALL_MM, y: NORTH_MM + HALF_WALL_MM }
const OPEN_FIRST: Point = { x: 2000, y: 1500 }
const OPEN_SECOND: Point = { x: 5000, y: 4000 }
const OPEN_THIRD: Point = { x: 5500, y: 1000 }
const OPEN_FOURTH: Point = { x: 7500, y: 2500 }

function nearTo(corner: Point, towards: Point): Point {
  return {
    x: corner.x + Math.sign(towards.x - corner.x) * NEAR_MM,
    y: corner.y + Math.sign(towards.y - corner.y) * NEAR_MM,
  }
}

async function mountArmed(options?: Parameters<typeof mountRoofTool>[0]) {
  const mounted = mountRoofTool(options)
  await armRoofTool()
  return mounted
}

describe('two presses with the Roof tool', () => {
  it('draw a roof of the period on the outer faces of the walls from two snapped corners', async () => {
    const { pressAt, roofs, dispatched } = await mountArmed()

    pressAt(nearTo(SOUTHWEST, { x: 0, y: 0 }))
    pressAt(nearTo(NORTHEAST, { x: 0, y: 0 }))

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(roofs()).toHaveLength(1)
    const roof = roofs()[0]!
    expect(roof.pitch).toBe(VICTORIAN_PITCH)
    expect(roof.overhang).toBe(VICTORIAN_OVERHANG_MM)
    expect(roof.outline.map((edge) => edge.kind)).toEqual(['eave', 'eave', 'eave', 'eave'])
    expect(roofCorners(roof)).toEqual(axisRectangle(SOUTHWEST, NORTHEAST))
  })

  it('put one edge on the south face when the first press is near its middle', async () => {
    const { pressAt, roofs } = await mountArmed()

    pressAt({ x: 4000, y: SOUTH_FACE_MM + NEAR_MM })
    pressAt({ x: 7000, y: 4000 })

    expect(roofCorners(roofs()[0]!)).toEqual(
      axisRectangle({ x: 4000, y: SOUTH_FACE_MM }, { x: 7000, y: 4000 }),
    )
  })

  it('give sides parallel or square to the walls of a story turned 30 degrees', async () => {
    const { pressAt, roofs } = await mountArmed({
      walls: turnedRectangleWalls(SIDE_ANGLE_DEGREES),
    })
    const southwest = turned(SOUTHWEST, SIDE_ANGLE_DEGREES)
    const northeast = turned(NORTHEAST, SIDE_ANGLE_DEGREES)

    pressAt({ x: southwest.x + NEAR_MM, y: southwest.y })
    pressAt({ x: northeast.x - NEAR_MM, y: northeast.y })

    const corners = roofs()[0]!.outline.map((edge) => edge.start)
    expect(corners).toHaveLength(4)
    const wall = turned({ x: 1, y: 0 }, SIDE_ANGLE_DEGREES)
    corners.forEach((corner, index) => {
      const next = corners[(index + 1) % corners.length]!
      const side = { x: next.x - corner.x, y: next.y - corner.y }
      const length = Math.hypot(side.x, side.y)
      const alongWall = Math.abs(side.x * wall.x + side.y * wall.y) / length
      const acrossWall = Math.abs(side.x * wall.y - side.y * wall.x) / length
      expect(Math.min(alongWall, acrossWall)).toBeCloseTo(0, 6)
    })
    for (const expected of [southwest, northeast]) {
      expect(
        corners.some((c) => Math.hypot(c.x - expected.x, c.y - expected.y) < ROUNDING_MM),
      ).toBe(true)
    }
  })

  it('in open ground draw a roof on the plan axes with the two points as opposite corners', async () => {
    const { pressAt, roofs } = await mountArmed()

    pressAt(OPEN_FIRST)
    pressAt(OPEN_SECOND)

    expect(roofCorners(roofs()[0]!)).toEqual(axisRectangle(OPEN_FIRST, OPEN_SECOND))
  })

  it('set the raw points when snapping is switched off', async () => {
    const { pressAt, roofs, turnSnappingOff } = await mountArmed()
    turnSnappingOff()
    const first = nearTo(SOUTHWEST, { x: 0, y: 0 })
    const second = nearTo(NORTHEAST, { x: 0, y: 0 })

    pressAt(first)
    pressAt(second)

    expect(roofCorners(roofs()[0]!)).toEqual(axisRectangle(first, second))
  })
})

describe('the rectangle in progress', () => {
  it('shows as the outline and follows the pointer after the first press', async () => {
    const { pressAt, moveTo, outlineCorners } = await mountArmed()
    pressAt(OPEN_FIRST)

    moveTo(OPEN_SECOND)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(OPEN_FIRST, OPEN_SECOND))

    moveTo(OPEN_FOURTH)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(OPEN_FIRST, OPEN_FOURTH))
  })

  it('is not shown before the first press', async () => {
    const { moveTo, outlineCorners } = await mountArmed()

    moveTo(OPEN_FIRST)

    expect(outlineCorners()).toBeNull()
  })
})

describe('a roof placed by two presses', () => {
  it('is the selection', async () => {
    const { pressAt, roofs, selection } = await mountArmed()

    pressAt(OPEN_FIRST)
    pressAt(OPEN_SECOND)

    const key = elementKey({ kind: ROOF_KIND_ID, id: roofs()[0]!.id })
    expect([...selection.getSelectedIds()]).toEqual([key])
  })

  it('is one undo step', async () => {
    const { pressAt, roofs, session } = await mountArmed()
    pressAt(OPEN_FIRST)
    pressAt(OPEN_SECOND)
    expect(roofs()).toHaveLength(1)

    session.undo()

    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('leaves the tool armed, and a third press starts a new rectangle', async () => {
    const { pressAt, moveTo, roofs, outlineCorners } = await mountArmed()
    pressAt(OPEN_FIRST)
    pressAt(OPEN_SECOND)
    expect(screen.getByRole('radio', { name: 'Roof' })).toBeChecked()
    expect(outlineCorners()).toBeNull()

    pressAt(OPEN_THIRD)
    moveTo(OPEN_FOURTH)
    expect(roofs()).toHaveLength(1)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(OPEN_THIRD, OPEN_FOURTH))

    pressAt(OPEN_FOURTH)
    expect(roofs()).toHaveLength(2)
  })
})

describe('a second press on the first corner', () => {
  it('adds nothing, says no roof fits, and keeps the first corner', async () => {
    const { pressAt, moveTo, roofs, session, outlineCorners } = await mountArmed()
    pressAt(OPEN_FIRST)

    pressAt(OPEN_FIRST)

    expect(planNotice()).toBe(NO_FIT)
    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
    moveTo(OPEN_SECOND)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(OPEN_FIRST, OPEN_SECOND))
  })
})
