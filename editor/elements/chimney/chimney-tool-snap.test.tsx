import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  addChimney,
  createChimney,
  createWall,
  placedChimneyFootprint,
  type Point,
} from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { inMillimeters } from '../roof/roof-tool-plan-test-support'
import { turned, turnedRectangleWalls } from '../roof/roof-tool-test-support'
import {
  GROUND_FLOOR_ID,
  mountArmed,
  planNotice,
  press,
  roundedPosition,
  stackAround,
  UPPER_FLOOR_ID,
} from './chimney-tool-test-support'

const OCCUPIED = 'A chimney already stands there'
const HALF_STACK_MM = 305
const WALL_FACE_OFFSET_MM = 100
const TURN_DEGREES = 30
const TURN_RADIANS = (TURN_DEGREES * Math.PI) / 180
const ANGLE_TOLERANCE_RAD = 1e-9
const DISTANCE_TOLERANCE_MM = 1e-6

const INSIDE_SOUTH: Point = { x: 4000, y: 150 }
const OUTSIDE_SOUTH: Point = { x: 4000, y: -150 }
const NEAR_INSIDE_CORNER: Point = { x: 150, y: 130 }
const OPEN_FLOOR: Point = { x: 2000, y: 3000 }
const FLUSH_ON_SOUTH: Point = { x: 4000, y: 405 }
const BESIDE_STANDING_STACK_IN_SNAP_RANGE: Point = { x: 4100, y: 60 }
const NEXT_TO_FLUSH: Point = { x: 4700, y: 150 }
const ONE_STEP_EAST_OF_ORIGIN: Point = { x: CANDIDATE_STEP_MM, y: 0 }

/** A point `intoRoomMm` into the room from the middle of the turned south wall's inner face. */
function besideTurnedSouthFace(intoRoomMm: number): Point {
  const middle = turned({ x: 4000, y: 0 }, TURN_DEGREES)
  const inward = turned({ x: 0, y: 1 }, TURN_DEGREES)
  const offset = WALL_FACE_OFFSET_MM + intoRoomMm
  return { x: middle.x + inward.x * offset, y: middle.y + inward.y * offset }
}

/** How far `point` lies from the turned south wall's inner face, along its inward normal. */
function distanceFromTurnedSouthFace(point: Point): number {
  const middle = turned({ x: 4000, y: 0 }, TURN_DEGREES)
  const inward = turned({ x: 0, y: 1 }, TURN_DEGREES)
  const fromCenterLine = (point.x - middle.x) * inward.x + (point.y - middle.y) * inward.y
  return fromCenterLine - WALL_FACE_OFFSET_MM
}

describe('a press with the Chimney tool near a wall face', () => {
  it('sets the stack flush on the inner face of the south wall, inside the room', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(INSIDE_SOUTH)

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(FLUSH_ON_SOUTH)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('sets the stack flush on the outer face of the south wall, outside the house', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(OUTSIDE_SOUTH)

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual({ x: 4000, y: -405 })
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('sets the stack into the inside corner when the press is near the corner', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(NEAR_INSIDE_CORNER)

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual({ x: 405, y: 405 })
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('turns the stack with a wall that runs at 30 degrees, flush on its face', async () => {
    const { pressAt, chimneys } = await mountArmed({ walls: turnedRectangleWalls(TURN_DEGREES) })

    pressAt(besideTurnedSouthFace(50))

    expect(chimneys()).toHaveLength(1)
    const stack = chimneys()[0]!
    expect(Math.abs(stack.rotation - TURN_RADIANS)).toBeLessThan(ANGLE_TOLERANCE_RAD)
    expect(Math.abs(distanceFromTurnedSouthFace(stack.position) - HALF_STACK_MM)).toBeLessThan(
      DISTANCE_TOLERANCE_MM,
    )
  })

  it('places an unrotated stack centered on a point far from every wall face', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(OPEN_FLOOR)

    expect(roundedPosition(chimneys()[0]!)).toEqual(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('is refused at the center of the snapped stack, and a stack beside it is placed', async () => {
    const { pressAt, chimneys, session } = await mountArmed()
    act(() =>
      session.dispatch(
        addChimney(createChimney({ position: FLUSH_ON_SOUTH, baseFloorId: GROUND_FLOOR_ID })),
      ),
    )

    pressAt(BESIDE_STANDING_STACK_IN_SNAP_RANGE)

    expect(chimneys()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)
    pressAt(NEXT_TO_FLUSH)
    expect(chimneys()).toHaveLength(2)
    expect(roundedPosition(chimneys()[1]!)).toEqual({ x: 4700, y: 405 })
    expect(planNotice()).toBeNull()
  })
})

describe('the ghost of the Chimney tool near a wall face', () => {
  it('shows the stack a press there would place, flush on the face', async () => {
    const { moveTo, ghostCorners } = await mountArmed()

    moveTo(INSIDE_SOUTH)

    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))
  })

  it('shows the turned footprint of the stack a press on a wall at 30 degrees would place', async () => {
    const { moveTo, ghostCorners, pressAt, chimneys } = await mountArmed({
      walls: turnedRectangleWalls(TURN_DEGREES),
    })
    const near = besideTurnedSouthFace(50)
    moveTo(near)
    const ghost = ghostCorners()

    pressAt(near)

    const placed = chimneys()[0]!
    expect(Math.abs(placed.rotation - TURN_RADIANS)).toBeLessThan(ANGLE_TOLERANCE_RAD)
    expect(ghost).toEqual(
      inMillimeters(
        placedChimneyFootprint({ position: placed.position, rotation: placed.rotation }),
      ),
    )
  })

  it('shows the stack centered on the pointer when no wall face is near', async () => {
    const { moveTo, ghostCorners } = await mountArmed()

    moveTo(OPEN_FLOOR)

    expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
  })
})

describe('the Chimney tool beside a corner of 60 degrees', () => {
  const sharpCornerWalls = [
    createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'along', thickness: 200 }),
    createWall({ x: 0, y: 0 }, turned({ x: 4000, y: 0 }, 60), { id: 'slant', thickness: 200 }),
  ]
  /** 400 mm along the inner face from the corner, past the reach of the corner. */
  const BESIDE_SHARP_CORNER: Point = { x: 573, y: 130 }
  const CLEAR_OF_SHARP_CORNER: Point = { x: 830, y: 405 }

  it('shows and places the stack clear of the other wall', async () => {
    const { moveTo, ghostCorners, pressAt, chimneys } = await mountArmed({
      walls: sharpCornerWalls,
    })

    moveTo(BESIDE_SHARP_CORNER)
    expect(ghostCorners()).toEqual(stackAround(CLEAR_OF_SHARP_CORNER))
    pressAt(BESIDE_SHARP_CORNER)

    expect(roundedPosition(chimneys()[0]!)).toEqual(CLEAR_OF_SHARP_CORNER)
  })
})

describe('the keyboard candidate of the Chimney tool next to a wall face', () => {
  it('shows the stack where a press at the candidate would set it', async () => {
    const { ghostCorners, candidate, stackWhereItSnaps } = await mountArmed()

    await press('ArrowRight')

    expect(candidate()).toEqual(ONE_STEP_EAST_OF_ORIGIN)
    expect(ghostCorners()).toEqual(stackWhereItSnaps(ONE_STEP_EAST_OF_ORIGIN))
  })

  it('is what the ghost returns to when the pointer leaves the plan', async () => {
    const { moveTo, leavePlan, ghostCorners, stackWhereItSnaps } = await mountArmed()
    await press('ArrowRight')
    moveTo(INSIDE_SOUTH)
    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))

    leavePlan()

    expect(ghostCorners()).toEqual(stackWhereItSnaps(ONE_STEP_EAST_OF_ORIGIN))
  })
})

describe('the Chimney tool with snapping turned off', () => {
  it('places the stack at the pressed point and shows the ghost there', async () => {
    const { turnSnappingOff, moveTo, ghostCorners, pressAt, chimneys } = await mountArmed()
    turnSnappingOff()

    moveTo(INSIDE_SOUTH)
    expect(ghostCorners()).toEqual(stackAround(INSIDE_SOUTH))
    pressAt(INSIDE_SOUTH)

    expect(roundedPosition(chimneys()[0]!)).toEqual(INSIDE_SOUTH)
    expect(chimneys()[0]!.rotation).toBe(0)
  })
})

describe('the Chimney tool on a floor with no walls of its own', () => {
  it('does not snap to a wall face of the floor below', async () => {
    const { moveTo, ghostCorners, pressAt, chimneys } = await mountArmed({
      upperFloor: true,
      activeFloorId: UPPER_FLOOR_ID,
    })

    moveTo(INSIDE_SOUTH)
    expect(ghostCorners()).toEqual(stackAround(INSIDE_SOUTH))
    pressAt(INSIDE_SOUTH)

    expect(roundedPosition(chimneys()[0]!)).toEqual(INSIDE_SOUTH)
    expect(chimneys()[0]!.rotation).toBe(0)
  })
})
