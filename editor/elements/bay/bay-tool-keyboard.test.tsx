import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BAY_MESSAGES, type Bay, type Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  armBayTool,
  houseWithDoor,
  keyOf,
  liveRegionText,
  mountArmed,
  moveCandidateTo,
  planNotice,
  press,
  pressEscape,
} from './bay-tool-test-support'

const STEPS_TO_CLEAR_THE_FIRST_BAY = 26
const ON_SOUTH_WALL: Point = { x: 4000, y: -100 }
const ELSEWHERE_ON_SOUTH_WALL: Point = { x: 6400, y: -100 }
const OUTSIDE_THE_HOUSE = [
  { x: 2800, y: 0 },
  { x: 3400, y: -600 },
  { x: 4600, y: -600 },
  { x: 5200, y: 0 },
]
const INSIDE_THE_HOUSE = [
  { x: 2800, y: 0 },
  { x: 3400, y: 600 },
  { x: 4600, y: 600 },
  { x: 5200, y: 0 },
]

/** Dispatches a key press on the window and returns whether the tool claimed it. */
async function pressClaimed(key: string, modifiers: KeyboardEventInit = {}): Promise<boolean> {
  let claimed = false
  await act(async () => {
    const event = new KeyboardEvent('keydown', {
      key,
      bubbles: true,
      cancelable: true,
      ...modifiers,
    })
    window.dispatchEvent(event)
    claimed = event.defaultPrevented
  })
  return claimed
}

/** Lets the task that ends a key press pass, which is when the plan decides on a fit. */
async function endOfKeyPressTask(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve))
  })
}

function shiftedAlong(corners: readonly Point[], dx: number): Point[] {
  return corners.map(({ x, y }) => ({ x: x + dx, y }))
}

/** The bay without its id, so that two placements compare by what they place. */
function withoutId(bay: Bay): Bay {
  return { ...bay, id: '' }
}

function toolIsChecked(name: 'Bay window' | 'Select'): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

describe('the arrow keys with the Bay window tool', () => {
  it('walk the candidate along to a wall, and the ghost shows the bay that the nearest wall takes', async () => {
    const { candidate, ghostCorners } = await mountArmed()

    await moveCandidateTo(candidate, ON_SOUTH_WALL)

    expect(candidate()).toEqual(ON_SOUTH_WALL)
    expect(ghostCorners()).toEqual(OUTSIDE_THE_HOUSE)
  })
})

describe('F with the Bay window tool', () => {
  it('flips the ghost to the other side of the wall, and flips it back the second time', async () => {
    const { candidate, ghostCorners } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)

    await press('f')
    expect(ghostCorners()).toEqual(INSIDE_THE_HOUSE)
    await press('f')

    expect(ghostCorners()).toEqual(OUTSIDE_THE_HOUSE)
  })

  it('makes Enter place the bay on the flipped side', async () => {
    const { candidate, bays } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('f')

    await press('Enter')

    expect(bays()).toHaveLength(1)
    expect(bays()[0]).toMatchObject({ hostWallId: 'wall-0', position: 4000, side: 'positive' })
  })

  it('is claimed, and does not fit the view to the content', async () => {
    const { candidate, clientOf } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    const before = clientOf(ON_SOUTH_WALL)

    const claimed = await pressClaimed('f')
    await endOfKeyPressTask()

    expect(claimed).toBe(true)
    expect(clientOf(ON_SOUTH_WALL)).toEqual(before)
  })

  it('flips with Caps Lock on, which sends the capital letter without Shift', async () => {
    const { candidate, ghostCorners } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)

    await press('F')

    expect(ghostCorners()).toEqual(INSIDE_THE_HOUSE)
  })

  it.each([
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
    ['Alt', { altKey: true }],
    ['Shift', { shiftKey: true }],
  ])('with %s held flips nothing and is not claimed', async (_name, modifiers) => {
    const { candidate, ghostCorners } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)

    const claimed = await pressClaimed('f', modifiers)

    expect(claimed).toBe(false)
    expect(ghostCorners()).toEqual(OUTSIDE_THE_HOUSE)
  })

  it('holds through candidate moves by the arrow keys and by the pointer', async () => {
    const { candidate, ghostCorners, moveTo } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('f')

    await press('ArrowRight', 2)
    expect(ghostCorners()).toEqual(shiftedAlong(INSIDE_THE_HOUSE, 2 * CANDIDATE_STEP_MM))
    moveTo(ELSEWHERE_ON_SOUTH_WALL)

    expect(ghostCorners()).toEqual(shiftedAlong(INSIDE_THE_HOUSE, 2400))
  })

  it('ends at a placement by Enter, so the next bay is on the usual side again', async () => {
    const { candidate, bays } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('f')
    await press('Enter')

    await press('ArrowRight', STEPS_TO_CLEAR_THE_FIRST_BAY)
    await press('Enter')

    expect(bays().map((bay) => bay.side)).toEqual(['positive', 'negative'])
  })

  it('ends at a placement by a press, so the next bay is on the usual side again', async () => {
    const { candidate, pressAt, bays } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('f')
    pressAt(ON_SOUTH_WALL)

    pressAt(ELSEWHERE_ON_SOUTH_WALL)

    expect(bays().map((bay) => bay.side)).toEqual(['positive', 'negative'])
  })

  it('keeps the ghost away after the pointer leaves the plan, though the bay it would place changes', async () => {
    const { candidate, ghostCorners, leavePlan } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    leavePlan()

    await press('f')

    expect(ghostCorners()).toBeNull()
  })

  it('ends on leaving the tool, so the tool armed again shows the usual side', async () => {
    const { candidate, ghostCorners, moveTo } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('f')
    await pressEscape()
    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))

    await armBayTool()
    moveTo(ON_SOUTH_WALL)

    expect(ghostCorners()).toEqual(OUTSIDE_THE_HOUSE)
  })
})

describe('Enter with the Bay window tool', () => {
  it('places the bay that a press at the candidate places, in one undo step, selected', async () => {
    const { pressAt, candidate, bays, dispatched, selection, session } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)

    await press('Enter')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-bay'])
    expect(bays()).toHaveLength(1)
    const keyboardBay = bays()[0]!
    expect([...selection.getSelectedIds()]).toEqual([keyOf(keyboardBay)])
    expect(screen.getByRole('option', { name: /^Bay window 1,/ })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    act(() => session.undo())
    expect(bays()).toEqual([])
    expect(session.canUndo()).toBe(false)
    pressAt(ON_SOUTH_WALL)
    expect(bays()).toHaveLength(1)
    expect(withoutId(bays()[0]!)).toEqual(withoutId(keyboardBay))
  })

  it('leaves the Bay window tool armed, so a second bay elsewhere is "Bay window 2"', async () => {
    const { candidate, bays } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('Enter')

    await press('ArrowRight', STEPS_TO_CLEAR_THE_FIRST_BAY)
    await press('Enter')

    expect(bays()).toHaveLength(2)
    expect(toolIsChecked('Bay window')).toBe(true)
    expect(screen.getByRole('option', { name: /^Bay window 2,/ })).toBeInTheDocument()
  })

  it('where a rule refuses the bay adds nothing and says why, however often it is pressed', async () => {
    const { candidate, bays, dispatched, selection } = await mountArmed({
      project: houseWithDoor(),
    })
    await moveCandidateTo(candidate, ON_SOUTH_WALL)

    await press('Enter')
    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnOpening)
    await press('Enter')

    expect(planNotice()).toBe(BAY_MESSAGES.acrossAnOpening)
    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
    expect(selection.getSelectedIds().size).toBe(0)
  })

  it('held down places one bay and claims its repeats, which refuse nothing', async () => {
    const { candidate, bays } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    await press('Enter')
    const spoken = liveRegionText()

    await press('Enter', 5, { repeat: true })

    expect(bays()).toHaveLength(1)
    expect(planNotice()).toBeNull()
    expect(spoken).toMatch(/placed|added/i)
    expect(liveRegionText()).toBe(spoken)
    expect(await pressClaimed('Enter', { repeat: true })).toBe(true)
  })

  it('on the focused armed Bay window chip places a bay at the candidate', async () => {
    const { candidate, bays } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    const chip = screen.getByRole('radio', { name: 'Bay window' })
    act(() => chip.focus())

    await act(async () => {
      chip.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    })

    expect(bays()).toHaveLength(1)
  })

  it('with no active floor places nothing and does not throw', async () => {
    const { bays, dispatched } = await mountArmed({ activeFloorId: null })

    await press('ArrowRight', 2)
    await press('Enter')

    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('with no active floor leaves the key unclaimed, where with an active floor it is claimed', async () => {
    await mountArmed()
    expect(await pressClaimed('Enter')).toBe(true)
    cleanup()

    await mountArmed({ activeFloorId: null })

    expect(await pressClaimed('Enter')).toBe(false)
  })
})

describe('keys that belong to something other than the plan', () => {
  it('typed in a text field move no candidate, flip nothing, and place no bay', async () => {
    const { candidate, ghostCorners, bays, dispatched } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    render(<input aria-label="Scratch note" />)
    await userEvent.click(screen.getByRole('textbox', { name: 'Scratch note' }))

    await userEvent.keyboard('{ArrowRight}{ArrowUp}f{Enter}{ArrowLeft}')

    expect(candidate()).toEqual(ON_SOUTH_WALL)
    expect(ghostCorners()).toEqual(OUTSIDE_THE_HOUSE)
    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('Enter on a focused button presses the button and places no bay', async () => {
    const { candidate, bays, dispatched } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    const pressed = vi.fn()
    render(<button onClick={pressed}>Scratch button</button>)
    screen.getByRole('button', { name: 'Scratch button' }).focus()

    await userEvent.keyboard('{Enter}')

    expect(pressed).toHaveBeenCalledTimes(1)
    expect(bays()).toEqual([])
    expect(dispatched()).toEqual([])
  })
})

describe('Escape with the Bay window tool', () => {
  it('is not claimed, returns to Select, and removes the ghost and the candidate', async () => {
    const { ghostCorners, candidate } = await mountArmed()
    await moveCandidateTo(candidate, ON_SOUTH_WALL)
    expect(ghostCorners()).not.toBeNull()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(false)
    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
    expect(ghostCorners()).toBeNull()
    expect(candidate()).toBeNull()
  })
})
