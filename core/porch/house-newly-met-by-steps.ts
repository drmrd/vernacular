import type { Porch, PorchSteps } from '../model/porch'
import { resolveGradeElevation } from '../model/site'
import type { Floor, Project } from '../model/types'
import { solidsMetByFlight, solidToName } from './flight-beside-house'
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
  return solidsMetByFlight(porch, flight, porchContextOf(project, floor))
}

/** Compares all the parts of a project that the search reads: of the site, only the grade. */
function readsTheSame(before: Project, after: Project): boolean {
  return (
    before.floors === after.floors &&
    before.chimneys === after.chimneys &&
    resolveGradeElevation(before.site) === resolveGradeElevation(after.site)
  )
}

/**
 * The part of the house that a flight of steps of `after` meets and the same flight of `before` did
 * not meet, a bay before a chimney before a wall. A flight that `before` does not hold does not
 * count (ADR-0333).
 */
export function houseSolidNewlyMetBySteps(before: Project, after: Project): HouseSolid | undefined {
  if (readsTheSame(before, after)) return undefined
  const flightsBefore = standingFlights(before)
  const newlyMet = standingFlights(after).flatMap((standing) => {
    const stoodBefore = flightsBefore.find(
      ({ porch, flight }) => porch.id === standing.porch.id && flight.id === standing.flight.id,
    )
    if (stoodBefore === undefined) return []
    const metNow = solidsMetBy(standing, after)
    if (metNow.length === 0) return []
    const metBefore = solidsMetBy(stoodBefore, before).map(({ id }) => id)
    return metNow.filter(({ id }) => !metBefore.includes(id))
  })
  return solidToName(newlyMet)
}
