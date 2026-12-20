import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point, Roof } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
  pressEscape,
  roofCorners,
  toolIsChecked,
} from './roof-tool-plan-test-support'
import {
  armRoofTool,
  EAST_MM,
  mountRoofTool,
  NORTH_MM,
  planNotice,
  WALL_THICKNESS_MM,
} from './roof-tool-test-support'

const HALF_WALL_MM = WALL_THICKNESS_MM / 2
const CORNER_SET = 'Roof corner set'
const CORNER_SET_ON_FACE = 'Roof corner set on a wall face'
const CORNER_CLEARED = 'Roof corner cleared'

const ORIGIN: Point = { x: 0, y: 0 }
const SOUTHWEST: Point = { x: -HALF_WALL_MM, y: -HALF_WALL_MM }
const OPEN_FIRST: Point = { x: 2000, y: 1500 }
const OPEN_SECOND: Point = { x: 5000, y: 4000 }
// East of the eave of the roof the "Cover this story" test draws, so no press lands on a roof.
const OPEN_THIRD: Point = { x: 10000, y: 1000 }
const OPEN_FOURTH: Point = { x: 12000, y: 2500 }

async function mountArmed() {
  const mounted = mountRoofTool()
  await armRoofTool()
  // The clicked chip keeps focus, and a focused chip owns the arrow keys it roves with.
  act(() => (document.activeElement as HTMLElement).blur())
  return mounted
}

/** Arrow keys from the plan origin to `point`, which is a whole number of steps away. */
async function moveCandidateTo(point: Point): Promise<void> {
  await press(point.x < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(point.x) / CANDIDATE_STEP_MM)
  await press(point.y < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(point.y) / CANDIDATE_STEP_MM)
}

async function setCornerAt(point: Point): Promise<void> {
  await moveCandidateTo(point)
  await press('Enter')
}

function withoutIds(roof: Roof) {
  const { pitch, overhang, rakeOverhang, plateHeight, name } = roof
  const outline = roof.outline.map(({ start, kind }) => ({ start, kind }))
  return { name, outline, pitch, overhang, rakeOverhang, plateHeight }
}

interface Pressable {
  readonly pressAt: (point: Point) => void
  readonly roofs: () => readonly Roof[]
}

// The next two presses make a roof between exactly those two points, so no earlier key press left
// a corner behind.
function expectNextTwoPressesToDrawTheRoof({ pressAt, roofs }: Pressable): void {
  const before = roofs().length
  pressAt(OPEN_THIRD)
  pressAt(OPEN_FOURTH)
  expect(roofs().slice(before).map(roofCorners)).toEqual([axisRectangle(OPEN_THIRD, OPEN_FOURTH)])
}

describe('the candidate with the Roof tool', () => {
  it('shows at the plan origin when the tool arms', async () => {
    const { candidate } = await mountArmed()

    expect(candidate()).toEqual(ORIGIN)
  })

  it('moves by one step for each arrow key and says where it is', async () => {
    const { candidate } = await mountArmed()

    await press('ArrowRight')
    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: 0 })
    expect(liveRegionText()).toBe('Candidate at 100, 0')

    await press('ArrowUp')
    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: CANDIDATE_STEP_MM })
    expect(liveRegionText()).toBe('Candidate at 100, 100')

    await press('ArrowLeft', 2)
    await press('ArrowDown')
    expect(candidate()).toEqual({ x: -CANDIDATE_STEP_MM, y: 0 })
    expect(liveRegionText()).toBe('Candidate at -100, 0')
  })

  it('moves by one step for each repeat of an arrow key held down', async () => {
    const { candidate } = await mountArmed()

    await press('ArrowRight', 3, { repeat: true })

    expect(candidate()).toEqual({ x: 3 * CANDIDATE_STEP_MM, y: 0 })
  })
})

describe('Enter with the Roof tool', () => {
  it('sets the first corner at the candidate and says so', async () => {
    const { outlineCorners } = await mountArmed()
    await moveCandidateTo(OPEN_FIRST)

    await press('Enter')

    expect(liveRegionText()).toBe(CORNER_SET)
    await press('ArrowRight')
    await press('ArrowUp')
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(OPEN_FIRST, { x: OPEN_FIRST.x + 100, y: OPEN_FIRST.y + 100 }),
    )
  })

  it('snaps the first corner to the wall faces when the candidate is within reach of them', async () => {
    const { outlineCorners } = await mountArmed()

    await press('Enter')

    expect(liveRegionText()).toBe(CORNER_SET_ON_FACE)
    await press('ArrowRight', 2)
    await press('ArrowUp', 3)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(SOUTHWEST, {
        x: SOUTHWEST.x + 2 * CANDIDATE_STEP_MM,
        y: SOUTHWEST.y + 3 * CANDIDATE_STEP_MM,
      }),
    )
  })

  it('shows the outline following each arrow key after the first corner', async () => {
    const { outlineCorners, candidate } = await mountArmed()
    await setCornerAt(OPEN_FIRST)

    await press('ArrowRight', 5)
    await press('ArrowUp', 4)

    const moved = { x: OPEN_FIRST.x + 500, y: OPEN_FIRST.y + 400 }
    expect(candidate()).toEqual(moved)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(OPEN_FIRST, moved))
    await press('ArrowLeft', 3)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(OPEN_FIRST, { x: moved.x - 300, y: moved.y }),
    )
  })

  it('on a second press draws the roof that two presses at the same points draw', async () => {
    const { pressAt, roofs, dispatched, selection, session } = await mountArmed()
    await press('Enter')
    await nudgeCandidateBy(OPEN_FIRST.x - SOUTHWEST.x, OPEN_FIRST.y - SOUTHWEST.y)

    await press('Enter')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(roofs()).toHaveLength(1)
    expect(roofs()[0]!.outline).toHaveLength(4)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).not.toBe(CORNER_SET)
    const keyboardRoof = roofs()[0]!
    expect(roofCorners(keyboardRoof)).toEqual(axisRectangle(SOUTHWEST, OPEN_FIRST))
    act(() => session.undo())
    expect(roofs()).toHaveLength(0)
    pressAt(ORIGIN)
    pressAt(OPEN_FIRST)
    expect(roofs()).toHaveLength(1)
    expect(withoutIds(roofs()[0]!)).toEqual(withoutIds(keyboardRoof))
  })

  it('on a second press at the same candidate adds no roof, says nothing new, and keeps the first corner', async () => {
    const { roofs, dispatched } = await mountArmed()
    await setCornerAt(OPEN_FIRST)

    await press('Enter')

    expect(planNotice()).toBeNull()
    expect(liveRegionText()).toBe(CORNER_SET)
    expect(roofs()).toEqual([])
    expect(dispatched()).toEqual([])
    await press('ArrowRight', 5)
    await press('ArrowUp', 4)
    await press('Enter')
    expect(roofs().map(roofCorners)).toEqual([
      axisRectangle(OPEN_FIRST, { x: OPEN_FIRST.x + 500, y: OPEN_FIRST.y + 400 }),
    ])
  })

  it('on the focused armed Roof chip sets a corner and says so', async () => {
    await mountArmed()
    await moveCandidateTo(OPEN_FIRST)
    const chip = screen.getByRole('radio', { name: 'Roof' })
    act(() => chip.focus())

    fireEvent.keyDown(chip, { key: 'Enter' })

    expect(liveRegionText()).toBe(CORNER_SET)
  })

  it('held down sets the first corner once and does not set a second corner at the same point', async () => {
    const { outlineCorners, roofs, dispatched } = await mountArmed()
    await moveCandidateTo(OPEN_FIRST)
    await press('Enter')

    await press('Enter', 3, { repeat: true })

    expect(planNotice()).toBeNull()
    expect(roofs()).toEqual([])
    expect(dispatched()).toEqual([])
    await press('ArrowRight')
    await press('ArrowUp')
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(OPEN_FIRST, {
        x: OPEN_FIRST.x + CANDIDATE_STEP_MM,
        y: OPEN_FIRST.y + CANDIDATE_STEP_MM,
      }),
    )
  })

  it('held down after the roof is placed sets no new first corner', async () => {
    const { outlineCorners, roofs } = await mountArmed()
    await setCornerAt(OPEN_FIRST)
    await press('ArrowRight', (OPEN_SECOND.x - OPEN_FIRST.x) / CANDIDATE_STEP_MM)
    await press('ArrowUp', (OPEN_SECOND.y - OPEN_FIRST.y) / CANDIDATE_STEP_MM)
    await press('Enter')
    expect(roofs()).toHaveLength(1)

    await press('Enter', 3, { repeat: true })

    await press('ArrowRight')
    expect(outlineCorners()).toBeNull()
    expect(roofs()).toHaveLength(1)
  })

  it('and a press for the second corner draw one roof', async () => {
    const { pressAt, roofs, dispatched } = await mountArmed()
    await setCornerAt(OPEN_FIRST)

    pressAt(OPEN_SECOND)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(roofs().map(roofCorners)).toEqual([axisRectangle(OPEN_FIRST, OPEN_SECOND)])
  })
})

describe('Escape with the Roof tool', () => {
  it('drops the first corner, says so, claims the key, and keeps the tool', async () => {
    const mounted = await mountArmed()
    await setCornerAt(OPEN_FIRST)
    await press('ArrowRight')
    expect(mounted.outlineCorners()).not.toBeNull()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(true)
    expect(liveRegionText()).toBe(CORNER_CLEARED)
    expect(toolIsChecked('Roof')).toBe(true)
    expect(mounted.outlineCorners()).toBeNull()
    await press('ArrowRight')
    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('at rest returns to Select', async () => {
    await mountArmed()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(false)
    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
  })
})

describe('keys that belong to something other than the plan', () => {
  it('typed in a text field move no candidate and set no corner', async () => {
    const mounted = await mountArmed()
    render(<input aria-label="Scratch note" />)
    await userEvent.click(screen.getByRole('textbox', { name: 'Scratch note' }))
    const spoken = liveRegionText()

    await userEvent.keyboard('{ArrowRight}{ArrowUp}{Enter}{ArrowLeft}')

    expect(mounted.candidate()).toEqual(ORIGIN)
    expect(liveRegionText()).toBe(spoken)
    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('an arrow on a focused plain button moves the candidate, as it does for every tool', async () => {
    const { candidate, outlineCorners } = await mountArmed()
    screen.getByRole('button', { name: 'Cover this story' }).focus()

    await userEvent.keyboard('{ArrowRight}{ArrowUp}')

    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: CANDIDATE_STEP_MM })
    expect(liveRegionText()).toBe('Candidate at 100, 100')
    expect(outlineCorners()).toBeNull()
  })

  it('on the focused "Cover this story" button cover the story and set no corner', async () => {
    const mounted = await mountArmed()
    screen.getByRole('button', { name: 'Cover this story' }).focus()

    await userEvent.keyboard('{Enter}')

    expect(mounted.roofs().map(roofCorners)).toEqual([
      axisRectangle(SOUTHWEST, { x: EAST_MM + HALF_WALL_MM, y: NORTH_MM + HALF_WALL_MM }),
    ])
    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(mounted.outlineCorners()).toBeNull()
    expect(liveRegionText()).not.toBe(CORNER_SET)
    expect(liveRegionText()).not.toBe(CORNER_SET_ON_FACE)
    expectNextTwoPressesToDrawTheRoof(mounted)
  })

  it('on an overlay proxy select its element and set no corner', async () => {
    const mounted = await mountArmed()
    const proxy = screen.getByRole('option', { name: /^Wall 1/ })
    proxy.focus()

    await userEvent.keyboard('{Enter}')

    expect(mounted.selection.getSelectedIds().size).toBe(1)
    expect(mounted.dispatched()).toEqual([])
    expect(mounted.outlineCorners()).toBeNull()
    expect(liveRegionText()).not.toBe(CORNER_SET)
    expect(liveRegionText()).not.toBe(CORNER_SET_ON_FACE)
    expectNextTwoPressesToDrawTheRoof(mounted)
  })
})
