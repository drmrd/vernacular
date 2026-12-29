import type { Porch, PorchSteps } from '../model/porch'
import type { Floor, Project } from '../model/types'
import { solidMetByFlight, solidToName } from './flight-beside-house'
import type { HouseSolid } from './house-solids'
import { porchContextOf } from './porch-context-of'
import { woundStoredPorch } from './porch-winding'

/** A flight of steps with the porch and the floor that it belongs to. */
interface StandingFlight {
  readonly floor: Floor
  /** The stored porch on its wound outline. */
  readonly porch: Porch
  /** One of the steps of the wound porch. */
  readonly flight: PorchSteps
}

function standingFlights({ floors }: Project): StandingFlight[] {
  return floors.flatMap((floor) =>
    (floor.porches ?? [])
      .map(woundStoredPorch)
      .flatMap((porch) => porch.steps.map((flight) => ({ floor, porch, flight }))),
  )
}

function solidsMetBy({ floor, porch, flight }: StandingFlight, project: Project): HouseSolid[] {
  const { solids = [], ...context } = porchContextOf(project, floor)
  return solids.filter(
    (solid) => solidMetByFlight(porch, flight, { ...context, solids: [solid] }) !== undefined,
  )
}

/**
 * The part of the house that a flight of steps of `after` meets and the same flight of `before` did
 * not meet, a bay before a chimney before a wall. A flight that `before` does not hold does not
 * count (ADR-0333).
 */
export function houseSolidNewlyMetBySteps(before: Project, after: Project): HouseSolid | undefined {
  const flightsBefore = standingFlights(before)
  const newlyMet = standingFlights(after).flatMap((standing) => {
    const stoodBefore = flightsBefore.find(
      ({ porch, flight }) => porch.id === standing.porch.id && flight.id === standing.flight.id,
    )
    if (stoodBefore === undefined) return []
    const metBefore = solidsMetBy(stoodBefore, before).map(({ id }) => id)
    return solidsMetBy(standing, after).filter(({ id }) => !metBefore.includes(id))
  })
  return solidToName(newlyMet)
}
