import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point, Roof } from '../../../core'
import { wasKeystrokeClaimed } from '../../plan/keyboard-guard'
import {
  axisRectangle,
  inMillimeters,
  pressEscape,
  roofCorners,
} from './roof-tool-plan-test-support'
import {
  armRoofTool,
  EAST_MM,
  GROUND_FLOOR_ID,
  mountRoofTool,
  NORTH_MM,
  planNotice,
  UPPER_FLOOR_ID,
  WALL_THICKNESS_MM,
} from './roof-tool-test-support'

const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const MIDDLE_BUTTON = 1
const SECONDARY_BUTTON = 2
const NO_FIT = 'No roof fits that rectangle'

const SOUTHWEST: Point = { x: -HALF_WALL_MM, y: -HALF_WALL_MM }
const OPEN_FIRST: Point = { x: 2000, y: 1500 }
const OPEN_SECOND: Point = { x: 5000, y: 4000 }
const OPEN_THIRD: Point = { x: 5500, y: 1000 }
const OPEN_FOURTH: Point = { x: 7500, y: 2500 }
const OPEN_NEAR_FIRST: Point = { x: 2100, y: 1600 }
const OPEN_LEVEL_WITH_FIRST: Point = { x: 5000, y: 1500 }
const ON_SOUTH_WALL: Point = { x: 4000, y: 0 }
const OUTSIDE_SOUTHWEST: Point = { x: -1000, y: -1000 }
const OUTSIDE_NORTHEAST: Point = { x: EAST_MM + 1000, y: NORTH_MM + 1000 }

async function mountArmed(options?: Parameters<typeof mountRoofTool>[0]) {
  const mounted = mountRoofTool(options)
  await armRoofTool()
  return mounted
}

function toolIsChecked(name: 'Roof' | 'Select'): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

interface Pressable {
  readonly pressAt: (point: Point) => void
  readonly roofs: () => readonly Roof[]
}

// The next two presses make a roof between exactly those two points, so no earlier press left a
// corner behind.
function expectNextTwoPressesToDrawTheRoof({ pressAt, roofs }: Pressable): void {
  pressAt(OPEN_THIRD)
  pressAt(OPEN_FOURTH)
  expect(roofs().map(roofCorners)).toEqual([axisRectangle(OPEN_THIRD, OPEN_FOURTH)])
}

describe('Escape with the Roof tool', () => {
  it('drops the first corner and the outline, claims the key, and keeps the tool', async () => {
    const mounted = await mountArmed()
    const { pressAt, moveTo, outlineCorners } = mounted
    pressAt(OPEN_FIRST)
    moveTo(OPEN_SECOND)
    expect(outlineCorners()).not.toBeNull()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(true)
    expect(toolIsChecked('Roof')).toBe(true)
    expect(outlineCorners()).toBeNull()
    moveTo(OPEN_LEVEL_WITH_FIRST)
    expect(outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('returns to Select when pressed a second time', async () => {
    const { pressAt } = await mountArmed()
    pressAt(OPEN_FIRST)
    await pressEscape()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(false)
    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
  })
})

describe('Escape typed in a text field with the Roof tool', () => {
  it('keeps the first corner and the outline and leaves the key to the field', async () => {
    const mounted = await mountArmed()
    render(<input aria-label="Scratch note" />)
    mounted.pressAt(OPEN_FIRST)
    mounted.moveTo(OPEN_SECOND)
    await userEvent.click(screen.getByRole('textbox', { name: 'Scratch note' }))
    let escape: KeyboardEvent | undefined
    window.addEventListener('keydown', (event) => (escape ??= event), { once: true })

    await userEvent.keyboard('{Escape}')

    expect(escape && wasKeystrokeClaimed(escape)).toBe(false)
    expect(toolIsChecked('Roof')).toBe(true)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      axisRectangle(OPEN_FIRST, OPEN_SECOND),
    )
    mounted.pressAt(OPEN_SECOND)
    expect(mounted.roofs().map(roofCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
  })
})

describe('a press that is not a corner', () => {
  it('with a button other than the primary one sets no corner', async () => {
    const mounted = await mountArmed()

    mounted.pressAt(OPEN_FIRST, { button: SECONDARY_BUTTON })
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('that starts a pan with the middle button sets no corner', async () => {
    const mounted = await mountArmed()

    mounted.pressAt(OPEN_FIRST, { button: MIDDLE_BUTTON })
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('that starts a pan with the space bar held sets no corner', async () => {
    const mounted = await mountArmed()

    mounted.holdSpace()
    mounted.pressAt(OPEN_FIRST)
    mounted.releaseSpace()
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('on a wall selects no wall under the Roof tool', async () => {
    const { pressAt, selection } = await mountArmed()

    pressAt(ON_SOUTH_WALL)

    expect(selection.getSelectedIds().size).toBe(0)
  })

  it('as a drag across the walls starts no marquee and selects nothing under the Roof tool', async () => {
    const { dragFromTo, selection, roofs } = await mountArmed()

    dragFromTo(OUTSIDE_SOUTHWEST, OUTSIDE_NORTHEAST)

    expect(selection.getSelectedIds().size).toBe(0)
    expect(roofs()).toEqual([])
  })
})

describe('the first corner', () => {
  it('is dropped when the active floor changes', async () => {
    const mounted = await mountArmed({ upperFloor: true })
    mounted.pressAt(OPEN_FIRST)

    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('is dropped when another tool is chosen and the Roof tool comes back', async () => {
    const mounted = await mountArmed()
    mounted.pressAt(OPEN_FIRST)

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    await armRoofTool()
    mounted.moveTo(OPEN_SECOND)

    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })
})

describe('presses with no active floor', () => {
  it('add nothing and do not throw', async () => {
    const { pressAt, roofs, session, dispatched } = await mountArmed({ activeFloorId: null })

    pressAt(OPEN_FIRST)
    pressAt(OPEN_SECOND)

    expect(roofs()).toEqual([])
    expect(session.canUndo()).toBe(false)
    expect(dispatched()).toEqual([])
  })
})

describe('two presses that leave no rectangle to roof', () => {
  it('with no width between them in open ground add nothing and say no roof fits', async () => {
    const { pressAt, roofs, dispatched } = await mountArmed()

    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)

    expect(planNotice()).toBe(NO_FIT)
    expect(roofs()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('keep the notice through pointer moves while the outline follows, until the next press', async () => {
    const { pressAt, moveTo, roofs, outlineCorners } = await mountArmed()
    pressAt(OPEN_FIRST)
    pressAt(OPEN_LEVEL_WITH_FIRST)
    expect(planNotice()).toBe(NO_FIT)

    moveTo(OPEN_NEAR_FIRST)

    expect(planNotice()).toBe(NO_FIT)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(OPEN_FIRST, OPEN_NEAR_FIRST),
    )
    pressAt(OPEN_SECOND)
    expect(roofs().map(roofCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
    expect(planNotice()).toBeNull()
  })

  it('on one outline corner add nothing, say nothing, and dispatch no roof with a missing coordinate', async () => {
    const { pressAt, roofs, dispatched } = await mountArmed()

    pressAt(SOUTHWEST)
    pressAt(SOUTHWEST)

    expect(planNotice()).toBeNull()
    expect(roofs()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('from a first press exactly on an outline corner give a roof of finite corners on the plan axes', async () => {
    const { pressAt, roofs } = await mountArmed()

    pressAt(SOUTHWEST)
    pressAt(OPEN_SECOND)

    const roof = roofs()[0]!
    const corners = roof.outline.map((edge) => edge.start)
    expect(corners.every(({ x, y }) => Number.isFinite(x) && Number.isFinite(y))).toBe(true)
    expect(roofCorners(roof)).toEqual(axisRectangle(SOUTHWEST, OPEN_SECOND))
  })
})
