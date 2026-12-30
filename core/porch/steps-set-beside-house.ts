import type { Porch, PorchSteps } from '../model/porch'
import { requireRule } from '../model/require-rule'
import { settledFlight, solidMetByFlight } from './flight-beside-house'
import type { PorchContext } from './porch-levels'
import { checkedPorch, porchWithSteps } from './porch-rules'
import { woundStoredPorch } from './porch-winding'
import { stepsInTheWaySentence } from './steps-in-the-way-sentences'

/** The stored flight with this id, when it stands in the way of the house already. */
function flightInTheWay(
  stored: Porch,
  flightId: string,
  context: PorchContext,
): PorchSteps | undefined {
  const flight = stored.steps.find(({ id }) => id === flightId)
  if (flight === undefined) return undefined
  return solidMetByFlight(stored, flight, context) === undefined ? undefined : flight
}

function hasSamePlaceAndSize(flight: PorchSteps, before: PorchSteps): boolean {
  return (
    flight.edgeId === before.edgeId &&
    flight.position === before.position &&
    flight.width === before.width &&
    flight.treadDepth === before.treadDepth
  )
}

function isNoLargerOnSameEdge(flight: PorchSteps, before: PorchSteps): boolean {
  return (
    flight.edgeId === before.edgeId &&
    flight.width <= before.width &&
    flight.treadDepth <= before.treadDepth
  )
}

/**
 * The flight at its nearest place clear of the house. One that stood in the way before stays when
 * only its finish changed, and also when its edge has no free place and it did not grow: a refusal
 * would keep a person from making it smaller (ADR-0333).
 */
function flightBesideHouse(
  porch: Porch,
  flight: PorchSteps,
  { context, stoodInTheWay }: { context: PorchContext; stoodInTheWay: PorchSteps | undefined },
): PorchSteps {
  if (stoodInTheWay !== undefined && hasSamePlaceAndSize(flight, stoodInTheWay)) return flight
  const { flight: settled, met } = settledFlight(porch, flight, context)
  if (met === undefined) return flight
  requireRule(
    settled !== undefined ||
      (stoodInTheWay !== undefined && isNoLargerOnSameEdge(flight, stoodInTheWay)),
    'porch/steps-in-the-way',
    stepsInTheWaySentence(met.kind),
  )
  return settled ?? flight
}

/**
 * The porch with its flights of steps replaced, each one that is new or changed at its nearest place
 * clear of the house and of the other flights. Throws an Error that names the broken rule, also when
 * the edge of a flight has no such place.
 */
export function porchWithStepsBesideHouse(
  porch: Porch,
  steps: readonly PorchSteps[],
  context: PorchContext,
): Porch {
  const stored = woundStoredPorch(porch)
  const settled = steps.reduce<Porch>(
    (current, flight) => {
      const stoodInTheWay = flightInTheWay(stored, flight.id, context)
      const placed = flightBesideHouse(current, flight, { context, stoodInTheWay })
      return {
        ...current,
        steps: current.steps.map((other) => (other.id === flight.id ? placed : other)),
      }
    },
    porchWithSteps(porch, steps),
  )
  return checkedPorch(settled)
}
