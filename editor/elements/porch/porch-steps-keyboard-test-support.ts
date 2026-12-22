import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  formatAdaptiveLength,
  preferencesForUnits,
  startingFlightPlace,
  woundStoredPorch,
  type FlightCandidate,
  type Point,
  type UnitSystem,
} from '../../../core'
import { flightCenter, type MountedPorch } from './porch-steps-ghost-test-support'
import { porchFlightNames } from './porch-flight-names'
import { addStepsButton } from './porch-steps-test-support'

/** The readers of a mounted porch that the keyboard tests need. */
type Readers = Pick<MountedPorch, 'storedPorch' | 'porch'> & {
  readonly candidateAt: (point: Point) => FlightCandidate | undefined
}

/** The point on its edge where the keyboard puts the ghost on arming. */
export function startingPoint({
  storedPorch,
  porch,
}: Pick<Readers, 'storedPorch' | 'porch'>): Point {
  const wound = woundStoredPorch(storedPorch() ?? porch)
  const place = startingFlightPlace(wound)
  if (place === undefined) throw new Error('The porch has no open side with room')
  return flightCenter(wound, place)
}

/** The name and the Position text of the flight that the snapped ghost at `point` shows. */
export function ghostAt(readers: Readers, point: Point, units: UnitSystem = 'metric') {
  const candidate = readers.candidateAt(point)
  if (candidate?.kind !== 'snapped') throw new Error('The ghost does not snap there')
  const { flight } = candidate.preview
  const wound = woundStoredPorch(readers.storedPorch() ?? readers.porch)
  const names = porchFlightNames({ outline: wound.outline, steps: [...wound.steps, flight] })
  return {
    flight,
    name: names.get(flight.id) ?? '',
    position: formatAdaptiveLength(flight.position, preferencesForUnits(units)),
  }
}

/** What the live region says for a ghost that is ready on arming. */
export function readySentence(name: string): string {
  return `${name} ready. Arrow keys move them, Enter adds them, Escape cancels`
}

/** What the live region says each time an arrow key moves the ghost onto a place. */
export function ghostSentence(name: string, position: string): string {
  return `${name}, position ${position}`
}

export const OUT_OF_REACH_SENTENCE = 'No open side within reach'

/** Focuses "Add steps" and presses the keys, as a keyboard user does. */
export async function pressOnAddSteps(keys: string): Promise<void> {
  act(() => addStepsButton().focus())
  await userEvent.keyboard(keys)
}

/** Focuses the plan's proxy of the porch and presses the keys. */
export async function pressOnThePorchProxy(keys: string): Promise<void> {
  act(() => screen.getByRole('option', { name: /^Porch 1/ }).focus())
  await userEvent.keyboard(keys)
}
