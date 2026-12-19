import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addChimney, createChimney, type Point } from '../../../core'
import {
  armChimneyTool,
  GROUND_FLOOR_ID,
  mountChimneyTool,
  planNotice,
  stackAround,
  UPPER_FLOOR_ID,
} from './chimney-tool-test-support'

const OCCUPIED = 'A chimney already stands there'

const INSIDE_SOUTH: Point = { x: 4000, y: 150 }
const FLUSH_ON_SOUTH: Point = { x: 4000, y: 405 }
const IN_THE_SOUTH_WALL: Point = { x: 4000, y: 50 }
const OPEN_FLOOR: Point = { x: 2000, y: 3000 }

async function mountArmed(options?: Parameters<typeof mountChimneyTool>[0]) {
  const mounted = mountChimneyTool(options)
  await armChimneyTool()
  return mounted
}

function holdAlt(): void {
  act(() => {
    fireEvent.keyDown(window, { key: 'Alt', altKey: true })
  })
}

function releaseAlt(): void {
  act(() => {
    fireEvent.keyUp(window, { key: 'Alt', altKey: false })
  })
}

function loseWindowFocus(): void {
  act(() => {
    fireEvent.blur(window)
  })
}

const ORIGIN: Point = { x: 0, y: 0 }

function roundedPosition(chimney: { readonly position: Point }): Point {
  return { x: Math.round(chimney.position.x), y: Math.round(chimney.position.y) }
}

describe('a press with the Chimney tool while Alt is held', () => {
  it('places the stack at the pressed point, unturned, instead of snapping to the wall face', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(INSIDE_SOUTH, { altKey: true })

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(INSIDE_SOUTH)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('places the stack the same as without Alt when no wall face is near', async () => {
    const { pressAt, chimneys } = await mountArmed()

    pressAt(OPEN_FLOOR, { altKey: true })

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('is refused only where the raw point lies inside a standing stack, not the snapped one', async () => {
    const { pressAt, chimneys, session } = await mountArmed()
    act(() =>
      session.dispatch(
        addChimney(createChimney({ position: FLUSH_ON_SOUTH, baseFloorId: GROUND_FLOOR_ID })),
      ),
    )

    pressAt(IN_THE_SOUTH_WALL)
    expect(chimneys()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)

    pressAt(IN_THE_SOUTH_WALL, { altKey: true })
    expect(chimneys()).toHaveLength(2)
    expect(roundedPosition(chimneys()[1]!)).toEqual(IN_THE_SOUTH_WALL)

    pressAt(INSIDE_SOUTH, { altKey: true })
    expect(chimneys()).toHaveLength(2)
    expect(planNotice()).toBe(OCCUPIED)
  })
})

describe('the ghost of the Chimney tool while Alt is held', () => {
  it('shows the stack centered on the pointer, not snapped to the wall face', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    holdAlt()

    moveTo(INSIDE_SOUTH)

    expect(ghostCorners()).toEqual(stackAround(INSIDE_SOUTH))
  })

  it('snaps back to the wall face when Alt is released, and off it again when Alt is held', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    holdAlt()
    moveTo(INSIDE_SOUTH)

    releaseAlt()
    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))

    holdAlt()
    expect(ghostCorners()).toEqual(stackAround(INSIDE_SOUTH))
  })
})

describe('the ghost of the Chimney tool after the pointer has left the plan', () => {
  async function mountWithPointerGone(options?: Parameters<typeof mountChimneyTool>[0]) {
    const mounted = await mountArmed(options)
    mounted.moveTo(INSIDE_SOUTH)
    mounted.leavePlan()
    expect(mounted.ghostCorners()).toEqual(mounted.stackWhereItSnaps(ORIGIN))
    return mounted
  }

  it('shows the raw candidate when Alt is pressed, not the last pointer point', async () => {
    const { ghostCorners } = await mountWithPointerGone()

    holdAlt()

    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
  })

  it('shows the candidate where it snaps when Alt is released', async () => {
    const { ghostCorners, stackWhereItSnaps } = await mountWithPointerGone()
    holdAlt()

    releaseAlt()

    expect(ghostCorners()).toEqual(stackWhereItSnaps(ORIGIN))
  })

  it('shows the raw candidate when snapping is turned off', async () => {
    const { turnSnappingOff, ghostCorners } = await mountWithPointerGone()

    turnSnappingOff()

    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
  })

  it('shows the candidate as the new active floor, which has no walls, would set it', async () => {
    const { changeActiveFloor, ghostCorners } = await mountWithPointerGone({ upperFloor: true })

    changeActiveFloor(UPPER_FLOOR_ID)

    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
  })
})

describe('the ghost of the Chimney tool after the window loses focus', () => {
  it('snaps to the wall face when the pointer moves, as a press there would', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    holdAlt()

    loseWindowFocus()
    moveTo(INSIDE_SOUTH)

    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))
  })
})
