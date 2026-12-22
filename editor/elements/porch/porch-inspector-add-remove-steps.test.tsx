import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addPorchSteps, type Porch, type PorchSteps } from '../../../core'
import {
  porchWithNoRoomForAFlight,
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import {
  enterLength,
  PORCH_FLOOR_ID,
  renderPorch,
  storedPorch,
} from './porch-inspector-test-support'

afterEach(cleanup)

const NO_ROOM_REASON = 'No open side has room for steps'
const EDITED_POSITION_MM = 1000
const EAST_FLIGHT: PorchSteps = {
  id: 'east-steps',
  edgeId: 'east',
  position: 1200,
  width: 1200,
  treadDepth: 280,
}

function flightsOf(porch: Porch | undefined): PorchSteps[] {
  if (porch === undefined) throw new Error('The session stores no porch')
  return porch.steps
}

function addButton() {
  return screen.getByRole('button', { name: 'Add steps' })
}

function removeButton(side: string) {
  return screen.getByRole('button', { name: `Remove ${side} steps` })
}

/** Presses "Add steps" with Enter. With no plan to place steps on, the list adds nothing. */
async function pressAddSteps() {
  const user = userEvent.setup()
  act(() => addButton().focus())
  await user.keyboard('{Enter}')
}

async function pressRemove(side: string) {
  const user = userEvent.setup()
  await user.click(removeButton(side))
}

describe('Porch inspector "Remove"', () => {
  it('removes a flight when its "Remove" is pressed, in one undo step', async () => {
    const porch = porchWithFlightsOnTwoSides()
    const { session } = renderPorch(porch)

    await pressRemove('east')

    expect(flightsOf(storedPorch(session))).toStrictEqual(
      porch.steps.filter((flight) => flight.id !== 'side-steps'),
    )
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('names each remove button for its flight', () => {
    renderPorch(porchWithFlightsOnTwoSides())

    expect(removeButton('south')).toHaveTextContent(/^Remove$/)
    expect(removeButton('east')).toHaveTextContent(/^Remove$/)
  })

  it('removes a flight when its "Remove" is activated with the Space key', async () => {
    const user = userEvent.setup()
    const porch = porchWithFlightsOnTwoSides()
    const { session } = renderPorch(porch)

    act(() => removeButton('south').focus())
    await user.keyboard(' ')

    expect(flightsOf(storedPorch(session))).toStrictEqual(
      porch.steps.filter((flight) => flight.id !== 'front-steps'),
    )
  })

  it('moves focus to "Add steps" after a flight is removed', async () => {
    const user = userEvent.setup()
    renderPorch(porchWithFlightsOnTwoSides())

    act(() => removeButton('east').focus())
    await user.keyboard(' ')

    expect(addButton()).toHaveFocus()
  })

  it('keeps an edit of a flight and the remove that follows it as two undo steps', async () => {
    const porch = porchWithFlightsOnTwoSides()
    const { session } = renderPorch(porch)
    const eastSteps = screen.getByRole('group', { name: 'East steps' })

    await enterLength('Position', EDITED_POSITION_MM, within(eastSteps))
    await pressRemove('east')
    act(() => session.undo())

    expect(flightsOf(storedPorch(session))).toStrictEqual(
      porch.steps.map((flight) =>
        flight.id === 'side-steps' ? { ...flight, position: EDITED_POSITION_MM } : flight,
      ),
    )
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })
})

describe('Porch inspector "Add steps"', () => {
  it('adds nothing when it is pressed with Enter and there is no plan to place the steps on', async () => {
    const porch = samplePorch()
    const { session } = renderPorch(porch)

    await pressAddSteps()

    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('adds nothing when it is pressed with the pointer and there is no plan to place the steps on', async () => {
    const porch = samplePorch()
    const { session } = renderPorch(porch)

    await userEvent.setup().click(addButton())

    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('stays available while an open side has room, with no reason given', () => {
    renderPorch(samplePorch())

    expect(addButton()).not.toHaveAttribute('aria-disabled', 'true')
    expect(addButton()).not.toHaveAccessibleDescription()
  })

  it('shows a flight added by the session in the list under the name of its side', () => {
    const porch = samplePorch()
    const { session } = renderPorch(porch)
    const stepsGroup = screen.getByRole('group', { name: 'Steps' })
    expect(within(stepsGroup).queryByRole('group', { name: 'East steps' })).toBeNull()

    act(() => session.dispatch(addPorchSteps(PORCH_FLOOR_ID, porch.id, EAST_FLIGHT)))

    expect(within(stepsGroup).getByRole('group', { name: 'East steps' })).toBeInTheDocument()
  })

  it('marks "Add steps" unavailable and describes it with "No open side has room for steps" when no open edge has room for a flight', () => {
    renderPorch(porchWithNoRoomForAFlight())

    expect(addButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addButton()).toHaveAccessibleDescription(NO_ROOM_REASON)
  })

  it('dispatches nothing when the unavailable "Add steps" is pressed', async () => {
    const porch = porchWithNoRoomForAFlight()
    const { session } = renderPorch(porch)

    await pressAddSteps()

    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('makes "Add steps" available again after a flight is removed', async () => {
    renderPorch(porchWithNoRoomForAFlight())
    expect(addButton()).toHaveAttribute('aria-disabled', 'true')

    await pressRemove('west')

    expect(addButton()).not.toHaveAttribute('aria-disabled', 'true')
    expect(addButton()).not.toHaveAccessibleDescription(NO_ROOM_REASON)
  })
})
