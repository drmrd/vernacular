import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { elementKey, PORCH_KIND_ID, type Point, type Porch } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  press,
  pressEscape,
  toolIsChecked,
} from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'
import {
  armPorchTool,
  FRONT_FACE_MM,
  mountPorchTool,
  porchCorners,
} from './porch-tool-test-support'

const CORNER_CLEARED = 'Porch corner cleared'
const NO_FLOOR = 'Choose a floor to draw a porch'

const ORIGIN: Point = { x: 0, y: 0 }
// A press here lands on the front face, so the porch stands against the wall.
const WEST_ON_FACE: Point = { x: 1000, y: FRONT_FACE_MM }
const EAST_OUT: Point = { x: 7000, y: -2500 }
const OPEN_FIRST: Point = { x: 2000, y: -4000 }
const OPEN_SECOND: Point = { x: 5000, y: -6000 }

async function mountArmed(options?: Parameters<typeof mountPorchTool>[0]) {
  const mounted = mountPorchTool(options)
  await armPorchTool()
  return mounted
}

/** Arrow keys that move the candidate by `dx` and `dy` millimeters, whole steps each. */
async function nudgeCandidateBy(dx: number, dy: number): Promise<void> {
  await press(dx < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(dx) / CANDIDATE_STEP_MM)
  await press(dy < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(dy) / CANDIDATE_STEP_MM)
}

async function setFirstCornerOnTheFace(): Promise<void> {
  await nudgeCandidateBy(WEST_ON_FACE.x, WEST_ON_FACE.y)
  await press('Enter')
}

async function setPorchCornersFromTheFace(): Promise<void> {
  await setFirstCornerOnTheFace()
  await nudgeCandidateBy(EAST_OUT.x - WEST_ON_FACE.x, EAST_OUT.y - WEST_ON_FACE.y)
  await press('Enter')
}

function withNeutralId(porch: Porch): unknown {
  return JSON.parse(JSON.stringify(porch).replaceAll(porch.id, 'porch'))
}

interface Pressable {
  readonly pressAt: (point: Point) => void
  readonly porches: () => readonly Porch[]
}

// The next two presses make a porch between exactly those two points, so no earlier key press left
// a corner behind.
function expectNextTwoPressesToDrawThePorch({ pressAt, porches }: Pressable): void {
  const before = porches().length
  pressAt(OPEN_FIRST)
  pressAt(OPEN_SECOND)
  expect(porches().slice(before).map(porchCorners)).toEqual([
    axisRectangle(OPEN_FIRST, OPEN_SECOND),
  ])
}

describe('the candidate with the Porch tool', () => {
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

  it('moves by one step for an arrow key held with Shift, as it does for the Roof tool', async () => {
    const { candidate } = await mountArmed()

    await press('ArrowRight', 1, { shiftKey: true })
    await press('ArrowUp', 1, { shiftKey: true })

    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: CANDIDATE_STEP_MM })
    expect(liveRegionText()).toBe('Candidate at 100, 100')
  })

  it('moves by one step for each repeat of an arrow key held down', async () => {
    const { candidate } = await mountArmed()

    await press('ArrowRight', 3, { repeat: true })

    expect(candidate()).toEqual({ x: 3 * CANDIDATE_STEP_MM, y: 0 })
  })
})

describe('Enter with the Porch tool', () => {
  it('sets the first corner on the wall face and shows the outline following each arrow key', async () => {
    const { outlineCorners } = await mountArmed()
    await setFirstCornerOnTheFace()

    await nudgeCandidateBy(EAST_OUT.x - WEST_ON_FACE.x, EAST_OUT.y - WEST_ON_FACE.y)

    expect(inMillimeters(outlineCorners() ?? [])).toEqual(axisRectangle(WEST_ON_FACE, EAST_OUT))
    await press('ArrowLeft', 5)
    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      axisRectangle(WEST_ON_FACE, { x: EAST_OUT.x - 500, y: EAST_OUT.y }),
    )
  })

  it('on a second press places the porch, selected, in one undo step', async () => {
    const { porches, dispatched, selection, session } = await mountArmed()

    await setPorchCornersFromTheFace()

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch'])
    expect(porches()).toHaveLength(1)
    expect(porchCorners(porches()[0]!)).toEqual(axisRectangle(WEST_ON_FACE, EAST_OUT))
    const key = elementKey({ kind: PORCH_KIND_ID, id: porches()[0]!.id })
    expect([...selection.getSelectedIds()]).toEqual([key])
    act(() => session.undo())
    expect(porches()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('draws the porch that two presses at the same points draw', async () => {
    const { pressAt, porches, session } = await mountArmed()
    await setPorchCornersFromTheFace()
    const keyboardPorch = porches()[0]!
    act(() => session.undo())

    pressAt(WEST_ON_FACE)
    pressAt(EAST_OUT)

    expect(porches()).toHaveLength(1)
    expect(withNeutralId(porches()[0]!)).toEqual(withNeutralId(keyboardPorch))
  })

  it('on the focused armed Porch chip sets a corner', async () => {
    const mounted = await mountArmed()
    await nudgeCandidateBy(WEST_ON_FACE.x, WEST_ON_FACE.y)
    const chip = screen.getByRole('radio', { name: 'Porch' })
    act(() => chip.focus())

    fireEvent.keyDown(chip, { key: 'Enter' })

    await nudgeCandidateBy(EAST_OUT.x - WEST_ON_FACE.x, EAST_OUT.y - WEST_ON_FACE.y)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      axisRectangle(WEST_ON_FACE, EAST_OUT),
    )
  })

  it('held down sets the first corner once and neither drops it nor refuses a rectangle', async () => {
    const mounted = await mountArmed()
    await setFirstCornerOnTheFace()

    await press('Enter', 3, { repeat: true })

    expect(planNotice()).toBeNull()
    expect(mounted.porches()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
    await nudgeCandidateBy(EAST_OUT.x - WEST_ON_FACE.x, EAST_OUT.y - WEST_ON_FACE.y)
    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      axisRectangle(WEST_ON_FACE, EAST_OUT),
    )
  })

  it('held down after the porch is placed sets no new first corner', async () => {
    const mounted = await mountArmed()
    await setPorchCornersFromTheFace()
    expect(mounted.porches()).toHaveLength(1)

    await press('Enter', 3, { repeat: true })

    await press('ArrowRight')
    expect(mounted.outlineCorners()).toBeNull()
    expect(mounted.porches()).toHaveLength(1)
  })

  it('with no active floor says to choose a floor, until a floor is chosen', async () => {
    const mounted = await mountArmed({ activeFloorId: null })

    await press('Enter')

    expect(planNotice()).toBe(NO_FLOOR)
    expect(mounted.porches()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
    mounted.changeActiveFloor(GROUND_FLOOR_ID)
    expect(planNotice()).toBeNull()
    expectNextTwoPressesToDrawThePorch(mounted)
  })

  it('and a press for the second corner draw one porch', async () => {
    const { pressAt, porches, dispatched } = await mountArmed()
    await setFirstCornerOnTheFace()

    pressAt(EAST_OUT)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch'])
    expect(porches().map(porchCorners)).toEqual([axisRectangle(WEST_ON_FACE, EAST_OUT)])
  })
})

describe('Escape with the Porch tool', () => {
  it('drops the first corner, says so, claims the key, and keeps the tool', async () => {
    const mounted = await mountArmed()
    await setFirstCornerOnTheFace()
    await press('ArrowRight')
    expect(mounted.outlineCorners()).not.toBeNull()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(true)
    expect(liveRegionText()).toBe(CORNER_CLEARED)
    expect(toolIsChecked('Porch')).toBe(true)
    expect(mounted.outlineCorners()).toBeNull()
    await press('ArrowRight')
    expect(mounted.outlineCorners()).toBeNull()
    expectNextTwoPressesToDrawThePorch(mounted)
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
    await press('ArrowRight')
    expect(mounted.candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: 0 })
  })

  it('on a focused button presses the button and sets no corner', async () => {
    const mounted = await mountArmed()
    const pressed = vi.fn()
    render(<button onClick={pressed}>Scratch action</button>)
    screen.getByRole('button', { name: 'Scratch action' }).focus()

    await userEvent.keyboard('{Enter}')

    expect(pressed).toHaveBeenCalledTimes(1)
    expect(mounted.outlineCorners()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
    expect(planNotice()).toBeNull()
    expectNextTwoPressesToDrawThePorch(mounted)
  })

  // Until the plan has a keyboard focus stop of its own, a plain button is where a user who works
  // with the keyboard alone moves the candidate on an empty floor, as under every other tool.
  it('an arrow on a focused plain button moves the candidate', async () => {
    const mounted = await mountArmed()
    render(<button type="button">Scratch action</button>)
    screen.getByRole('button', { name: 'Scratch action' }).focus()

    await userEvent.keyboard('{ArrowRight}{ArrowUp}')

    expect(mounted.candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: CANDIDATE_STEP_MM })
    expect(liveRegionText()).toBe('Candidate at 100, 100')
    expect(mounted.outlineCorners()).toBeNull()
  })

  it('on an overlay proxy select its element and set no corner', async () => {
    const mounted = await mountArmed()
    const proxy = screen.getByRole('option', { name: /^Wall 1/ })
    proxy.focus()

    await userEvent.keyboard('{Enter}')

    expect(mounted.selection.getSelectedIds().size).toBe(1)
    expect(mounted.dispatched()).toEqual([])
    expect(mounted.outlineCorners()).toBeNull()
    await press('ArrowRight')
    expect(mounted.candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: 0 })
  })
})
