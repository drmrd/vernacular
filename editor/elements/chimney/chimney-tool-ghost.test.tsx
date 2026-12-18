import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  armChimneyTool,
  GROUND_FLOOR_ID,
  liveRegionText,
  mountChimneyTool,
  planNotice,
  UPPER_FLOOR_ID,
} from './chimney-tool-test-support'

const HALF_STACK_MM = 305
const OCCUPIED = 'A chimney already stands there'

const ORIGIN: Point = { x: 0, y: 0 }
const FIRST: Point = { x: 2000, y: 3000 }
const INSIDE_FIRST: Point = { x: 2100, y: 3100 }
const SECOND: Point = { x: 4000, y: 3000 }
const THIRD: Point = { x: 6000, y: 2000 }

/** The corners, west to east and south to north, of the default stack centered on `center`. */
function stackAround(center: Point): Point[] {
  return [
    { x: center.x - HALF_STACK_MM, y: center.y - HALF_STACK_MM },
    { x: center.x - HALF_STACK_MM, y: center.y + HALF_STACK_MM },
    { x: center.x + HALF_STACK_MM, y: center.y - HALF_STACK_MM },
    { x: center.x + HALF_STACK_MM, y: center.y + HALF_STACK_MM },
  ]
}

async function mountArmed(options?: Parameters<typeof mountChimneyTool>[0]) {
  const mounted = mountChimneyTool(options)
  await armChimneyTool()
  return mounted
}

describe('the ghost of the Chimney tool', () => {
  it('shows one outline of the default stack on the plan origin, with the candidate marker there', async () => {
    const { ghostCorners, candidate } = await mountArmed()

    expect(screen.getAllByTestId('plan-tool-outline')).toHaveLength(1)
    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
    expect(candidate()).toEqual(ORIGIN)
  })

  it('follows the pointer and says nothing', async () => {
    const { moveTo, ghostCorners } = await mountArmed()
    const spoken = liveRegionText()

    moveTo(FIRST)

    expect(ghostCorners()).toEqual(stackAround(FIRST))
    expect(liveRegionText()).toBe(spoken)
  })

  it('is the footprint of the stack a press at the same point places', async () => {
    const { moveTo, ghostCorners, pressAt, session } = await mountArmed()
    moveTo(FIRST)
    const ghost = ghostCorners()

    pressAt(FIRST)

    const placed = session.getProject().chimneys![0]!
    expect(ghost).toEqual(
      stackAround({ x: Math.round(placed.position.x), y: Math.round(placed.position.y) }),
    )
  })

  it('stays under the pointer after a press, and the next pointer move moves it', async () => {
    const { pressAt, moveTo, ghostCorners } = await mountArmed()

    pressAt(FIRST)

    expect(ghostCorners()).toEqual(stackAround(FIRST))
    moveTo(SECOND)
    expect(ghostCorners()).toEqual(stackAround(SECOND))
  })

  it('stays under the pointer after a refused press', async () => {
    const { pressAt, ghostCorners } = await mountArmed()
    pressAt(FIRST)

    pressAt(INSIDE_FIRST)

    expect(planNotice()).toBe(OCCUPIED)
    expect(ghostCorners()).toEqual(stackAround(INSIDE_FIRST))
  })

  it('returns to the candidate when the pointer leaves the plan', async () => {
    const { moveTo, leavePlan, ghostCorners, candidate } = await mountArmed()
    moveTo(FIRST)

    leavePlan()

    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
    expect(candidate()).toEqual(ORIGIN)
  })

  it('stays when the active floor changes', async () => {
    const { moveTo, changeActiveFloor, ghostCorners } = await mountArmed({ upperFloor: true })
    moveTo(FIRST)

    changeActiveFloor(UPPER_FLOOR_ID)
    expect(ghostCorners()).toEqual(stackAround(FIRST))
    changeActiveFloor(GROUND_FLOOR_ID)
    expect(ghostCorners()).toEqual(stackAround(FIRST))
  })

  it('is removed with the candidate when Select is chosen, and shown at the origin when the Chimney tool is chosen again', async () => {
    const { moveTo, ghostCorners, candidate } = await mountArmed()
    moveTo(FIRST)

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    expect(ghostCorners()).toBeNull()
    expect(candidate()).toBeNull()

    await armChimneyTool()
    expect(ghostCorners()).toEqual(stackAround(ORIGIN))
    expect(candidate()).toEqual(ORIGIN)
  })

  it('is one outline under StrictMode', async () => {
    await mountArmed({ strictMode: true })

    expect(screen.getAllByTestId('plan-tool-outline')).toHaveLength(1)
  })
})

describe('the notice of a refused press with the Chimney tool', () => {
  it('is gone once a press elsewhere places a stack', async () => {
    const { pressAt, chimneys } = await mountArmed()
    pressAt(FIRST)
    pressAt(INSIDE_FIRST)
    expect(planNotice()).toBe(OCCUPIED)

    pressAt(THIRD)

    expect(chimneys()).toHaveLength(2)
    expect(planNotice()).toBeNull()
  })
})
