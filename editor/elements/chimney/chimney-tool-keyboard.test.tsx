import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Chimney, Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  keyOf,
  liveRegionText,
  mountArmed,
  mountChimneyTool,
  moveCandidateTo,
  planNotice,
  press,
  pressEscape,
  stackAround,
} from './chimney-tool-test-support'
import { pressClaimed } from '../../plan/plan-keyboard-test-support'

const OCCUPIED = 'A chimney already stands there'

const ORIGIN: Point = { x: 0, y: 0 }
const FIRST: Point = { x: 2000, y: 3000 }
const SECOND: Point = { x: 4000, y: 3000 }
// Outside a stack at FIRST, though a stack here would cut into it.
const CUTS_INTO_FIRST: Point = { x: 2500, y: 3000 }
const POINTER_SPOT: Point = { x: 6000, y: 2000 }

/** The stack without its id, at whole millimeters, so two placements compare by what they place. */
function withoutId(chimney: Chimney): Chimney {
  const { x, y } = chimney.position
  return { ...chimney, id: '', position: { x: Math.round(x), y: Math.round(y) } }
}

function toolIsChecked(name: 'Chimney' | 'Select'): boolean {
  return screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true'
}

describe('an arrow key with the Chimney tool', () => {
  it('moves the candidate by one step, puts the ghost on it, and says where it is', async () => {
    const { candidate, ghostCorners, stackWhereItSnaps } = await mountArmed()

    await press('ArrowRight')

    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: 0 })
    expect(ghostCorners()).toEqual(stackWhereItSnaps({ x: CANDIDATE_STEP_MM, y: 0 }))
    expect(liveRegionText()).toBe('Candidate at 100, 0')
    await press('ArrowUp')
    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: CANDIDATE_STEP_MM })
    expect(liveRegionText()).toBe('Candidate at 100, 100')
  })

  it('after a pointer move puts the ghost back on the candidate that the pointer left where it was', async () => {
    const { moveTo, candidate, ghostCorners, stackWhereItSnaps } = await mountArmed()
    await press('ArrowRight')

    moveTo(POINTER_SPOT)

    expect(ghostCorners()).toEqual(stackAround(POINTER_SPOT))
    expect(candidate()).toEqual({ x: CANDIDATE_STEP_MM, y: 0 })
    await press('ArrowRight')
    expect(candidate()).toEqual({ x: 2 * CANDIDATE_STEP_MM, y: 0 })
    expect(ghostCorners()).toEqual(stackWhereItSnaps({ x: 2 * CANDIDATE_STEP_MM, y: 0 }))
  })
})

describe('Enter with the Chimney tool', () => {
  it('places the stack that a press at the candidate places, in one undo step, selected', async () => {
    const { pressAt, candidate, chimneys, dispatched, selection, session } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)

    await press('Enter')

    expect(dispatched().map((command) => command.type)).toEqual(['project/add-chimney'])
    expect(chimneys()).toHaveLength(1)
    const keyboardStack = chimneys()[0]!
    expect(Math.round(keyboardStack.position.x)).toBe(FIRST.x)
    expect(Math.round(keyboardStack.position.y)).toBe(FIRST.y)
    expect([...selection.getSelectedIds()]).toEqual([keyOf(keyboardStack)])
    expect(screen.getByRole('option', { name: 'Chimney 1' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    act(() => session.undo())
    expect(chimneys()).toEqual([])
    expect(session.canUndo()).toBe(false)
    pressAt(FIRST)
    expect(chimneys()).toHaveLength(1)
    expect(withoutId(chimneys()[0]!)).toEqual(withoutId(keyboardStack))
  })

  it('leaves the Chimney tool armed, so a second stack elsewhere is "Chimney 2"', async () => {
    const { candidate, chimneys } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)
    await press('Enter')

    await moveCandidateTo(candidate, SECOND)
    await press('Enter')

    expect(chimneys()).toHaveLength(2)
    expect(toolIsChecked('Chimney')).toBe(true)
    expect(screen.getByRole('option', { name: 'Chimney 2' })).toBeInTheDocument()
  })

  it('inside a stack that already stands adds nothing and says so, however often it is pressed', async () => {
    const { pressAt, candidate, chimneys, dispatched, selection } = await mountArmed()
    pressAt(FIRST)
    act(() => selection.clear())
    await moveCandidateTo(candidate, FIRST)

    await press('Enter')
    expect(planNotice()).toBe(OCCUPIED)
    await press('Enter')

    expect(planNotice()).toBe(OCCUPIED)
    expect(chimneys()).toHaveLength(1)
    expect(dispatched()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(0)
  })

  it('beside a stack that the new one would cut into adds nothing and says so', async () => {
    const { pressAt, candidate, chimneys, dispatched } = await mountArmed()
    pressAt(FIRST)
    await moveCandidateTo(candidate, CUTS_INTO_FIRST)

    await press('Enter')

    expect(chimneys()).toHaveLength(1)
    expect(dispatched()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)
  })

  it('a second time at the candidate that the first Enter filled adds nothing and says so', async () => {
    const { candidate, chimneys, dispatched } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)

    await press('Enter')
    await press('Enter')

    expect(planNotice()).toBe(OCCUPIED)
    expect(chimneys()).toHaveLength(1)
    expect(dispatched()).toHaveLength(1)
  })

  it('held down places one stack and claims its repeats, which refuse nothing', async () => {
    const { candidate, chimneys } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)
    await press('Enter')
    const spoken = liveRegionText()

    await press('Enter', 5, { repeat: true })

    expect(chimneys()).toHaveLength(1)
    expect(planNotice()).toBeNull()
    expect(spoken).toMatch(/placed/i)
    expect(liveRegionText()).toBe(spoken)
    expect(await pressClaimed('Enter', { repeat: true })).toBe(true)
  })

  it('on the focused armed Chimney chip places a stack at the candidate', async () => {
    const { candidate, chimneys } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)
    const chip = screen.getByRole('radio', { name: 'Chimney' })
    act(() => chip.focus())

    fireEvent.keyDown(chip, { key: 'Enter' })

    expect(chimneys()).toHaveLength(1)
    expect(Math.round(chimneys()[0]!.position.x)).toBe(FIRST.x)
    expect(Math.round(chimneys()[0]!.position.y)).toBe(FIRST.y)
  })

  it('held down on the chip that it arms places no stack until it is pressed again', () => {
    const { chimneys } = mountChimneyTool()
    const chip = screen.getByRole('radio', { name: 'Chimney' })
    act(() => chip.focus())

    // A browser clicks a focused button on Enter; jsdom does not.
    fireEvent.keyDown(chip, { key: 'Enter' })
    fireEvent.click(chip)
    expect(toolIsChecked('Chimney')).toBe(true)
    for (let count = 0; count < 3; count += 1) {
      // `false` is a claimed key, so the browser does not click the chip again.
      expect(fireEvent.keyDown(chip, { key: 'Enter', repeat: true })).toBe(false)
    }
    expect(chimneys()).toEqual([])

    fireEvent.keyDown(chip, { key: 'Enter' })

    expect(chimneys()).toHaveLength(1)
  })

  it('with no active floor places nothing and does not throw', async () => {
    const { chimneys, dispatched } = await mountArmed({ activeFloorId: null })

    await press('ArrowRight', 2)
    await press('Enter')

    expect(chimneys()).toEqual([])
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
  it('typed in a text field move no candidate and place no stack', async () => {
    const { candidate, ghostCorners, chimneys, dispatched, stackWhereItSnaps } = await mountArmed()
    render(<input aria-label="Scratch note" />)
    await userEvent.click(screen.getByRole('textbox', { name: 'Scratch note' }))
    const spoken = liveRegionText()

    await userEvent.keyboard('{ArrowRight}{ArrowUp}{Enter}{ArrowLeft}')

    expect(candidate()).toEqual(ORIGIN)
    expect(ghostCorners()).toEqual(stackWhereItSnaps(ORIGIN))
    expect(liveRegionText()).toBe(spoken)
    expect(chimneys()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('Enter on a focused button presses the button and places no stack', async () => {
    const { chimneys, dispatched } = await mountArmed()
    const pressed = vi.fn()
    render(<button onClick={pressed}>Scratch button</button>)
    screen.getByRole('button', { name: 'Scratch button' }).focus()

    await userEvent.keyboard('{Enter}')

    expect(pressed).toHaveBeenCalledTimes(1)
    expect(chimneys()).toEqual([])
    expect(dispatched()).toEqual([])
  })

  it('Enter on an overlay proxy selects its element and places no stack', async () => {
    const { chimneys, dispatched, selection } = await mountArmed()
    screen.getByRole('option', { name: /^Wall 1/ }).focus()

    await userEvent.keyboard('{Enter}')

    expect(selection.getSelectedIds().size).toBe(1)
    expect(chimneys()).toEqual([])
    expect(dispatched()).toEqual([])
  })
})

describe('Escape with the Chimney tool', () => {
  it('is not claimed, returns to Select, and removes the ghost and the candidate', async () => {
    const { ghostCorners, candidate } = await mountArmed()
    await press('ArrowRight')
    expect(ghostCorners()).not.toBeNull()

    const { claimed } = await pressEscape()

    expect(claimed).toBe(false)
    await waitFor(() => expect(toolIsChecked('Select')).toBe(true))
    expect(ghostCorners()).toBeNull()
    expect(candidate()).toBeNull()
  })
})
