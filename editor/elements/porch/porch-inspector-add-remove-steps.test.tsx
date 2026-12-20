import { describe, it, expect, afterEach } from 'vitest'
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { withNewPorchSteps, type Porch, type PorchSteps } from '../../../core'
import {
  porchWithFlightOnEveryOpenSide,
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { enterLength, renderPorch, storedPorch } from './porch-inspector-test-support'

afterEach(cleanup)

const EVERY_SIDE_TAKEN_REASON = 'Every open side has steps'
const EDITED_POSITION_MM = 1000

function flightsOf(porch: Porch | undefined): PorchSteps[] {
  if (porch === undefined) throw new Error('The session stores no porch')
  return porch.steps
}

function withoutId(flight: PorchSteps | undefined): Omit<PorchSteps, 'id'> {
  if (flight === undefined) throw new Error('The porch holds no such flight')
  return {
    edgeId: flight.edgeId,
    position: flight.position,
    width: flight.width,
    treadDepth: flight.treadDepth,
  }
}

/** The flight that "Add steps" is expected to add: the last one `withNewPorchSteps` gives. */
function expectedNewFlight(porch: Porch): PorchSteps {
  const flight = withNewPorchSteps(porch)?.at(-1)
  if (flight === undefined) throw new Error('Every open edge of the porch holds a flight')
  return flight
}

function addButton() {
  return screen.getByRole('button', { name: 'Add steps' })
}

function removeButton(side: string) {
  return screen.getByRole('button', { name: `Remove ${side} steps` })
}

/** Presses "Add steps" with Enter: a pointer click arms the placement tool, and the keyboard adds at once. */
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
  it('adds the flight that withNewPorchSteps gives when "Add steps" is pressed', async () => {
    const porch = samplePorch()
    const { session } = renderPorch(porch)

    await pressAddSteps()

    const flights = flightsOf(storedPorch(session))
    expect(flights).toHaveLength(porch.steps.length + 1)
    expect(flights.slice(0, -1)).toStrictEqual(porch.steps)
    expect(withoutId(flights.at(-1))).toStrictEqual(withoutId(expectedNewFlight(porch)))
  })

  it('adds a flight when "Add steps" is activated with the Enter key', async () => {
    const user = userEvent.setup()
    const porch = samplePorch()
    const { session } = renderPorch(porch)

    act(() => addButton().focus())
    await user.keyboard('{Enter}')

    const flights = flightsOf(storedPorch(session))
    expect(flights).toHaveLength(porch.steps.length + 1)
    expect(withoutId(flights.at(-1))).toStrictEqual(withoutId(expectedNewFlight(porch)))
  })

  it('undoes two adds in a row one at a time', async () => {
    const porch = samplePorch()
    const { session } = renderPorch(porch)

    await pressAddSteps()
    const afterFirstAdd = storedPorch(session)
    await pressAddSteps()
    expect(flightsOf(storedPorch(session))).toHaveLength(porch.steps.length + 2)
    act(() => session.undo())

    expect(storedPorch(session)).toStrictEqual(afterFirstAdd)
    act(() => session.undo())
    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('shows the new flight in the list under the name of its side', async () => {
    renderPorch(samplePorch())
    const stepsGroup = screen.getByRole('group', { name: 'Steps' })
    expect(within(stepsGroup).queryByRole('group', { name: 'East steps' })).toBeNull()

    await pressAddSteps()

    expect(within(stepsGroup).getByRole('group', { name: 'East steps' })).toBeInTheDocument()
  })

  it('marks "Add steps" unavailable and describes it with "Every open side has steps" when every open edge holds a flight', () => {
    renderPorch(porchWithFlightOnEveryOpenSide())

    expect(addButton()).toHaveAttribute('aria-disabled', 'true')
    expect(addButton()).toHaveAccessibleDescription(EVERY_SIDE_TAKEN_REASON)
  })

  it('dispatches nothing when the unavailable "Add steps" is pressed', async () => {
    const porch = porchWithFlightOnEveryOpenSide()
    const { session } = renderPorch(porch)

    await pressAddSteps()

    expect(storedPorch(session)).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
  })

  it('makes "Add steps" available again after a flight is removed', async () => {
    renderPorch(porchWithFlightOnEveryOpenSide())
    expect(addButton()).toHaveAttribute('aria-disabled', 'true')

    await pressRemove('west')

    expect(addButton()).not.toHaveAttribute('aria-disabled', 'true')
    expect(addButton()).not.toHaveAccessibleDescription(EVERY_SIDE_TAKEN_REASON)
  })
})
