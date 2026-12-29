import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import { intervalsOfSolids, type SolidInterval } from './flight-strips'
import type { HouseSolid, HouseSolidKind } from './house-solids'
import { edgeLength, flightLiesWithin, flightsOverlap } from './porch-flight-span'
import type { PorchContext } from './porch-levels'
import { woundStoredPorch } from './porch-winding'

/** Which solid is named when a flight meets more than one. */
const NAMED_FIRST: readonly HouseSolidKind[] = ['bay', 'chimney', 'wall']

function solidMetAt(position: number, intervals: readonly SolidInterval[]): HouseSolid | undefined {
  const met = intervals.filter(
    ({ start, end }) => position > start + JOIN_DISTANCE_MM && position < end - JOIN_DISTANCE_MM,
  )
  return NAMED_FIRST.flatMap((kind) => met.filter(({ solid }) => solid.kind === kind))[0]?.solid
}

/**
 * The solid of the context that the flight meets, a bay before a chimney before a wall.
 * `flight.position` is in the frame of the wound outline. The flight need not be in the porch.
 */
export function solidMetByFlight(
  porch: Porch,
  flight: PorchSteps,
  context: PorchContext,
): HouseSolid | undefined {
  return solidMetAt(flight.position, intervalsOfSolids(woundStoredPorch(porch), flight, context))
}

export interface SettledFlight {
  /** The same object when it was free, a moved copy otherwise, undefined with no free place. */
  readonly flight: PorchSteps | undefined
  /** What was in the way at the place asked for. Absent for a free flight. */
  readonly met?: HouseSolid
}

/** The position nearest to the one asked for. A tie goes to the one nearer the start of the edge. */
function nearestTo(asked: number, positions: readonly number[]): number | undefined {
  return [...positions]
    .sort((first, second) => first - second)
    .reduce<
      number | undefined
    >((best, position) => (best === undefined || Math.abs(position - asked) < Math.abs(best - asked) - LENGTH_TOLERANCE_MM ? position : best), undefined)
}

/**
 * The flight at the nearest place on its edge where it is free. It keeps clear of the solids and of
 * the flights of the porch that have another id.
 */
export function settledFlight(
  porch: Porch,
  flight: PorchSteps,
  context: PorchContext,
): SettledFlight {
  const wound = woundStoredPorch(porch)
  // checkedPorch refuses a flight on an unknown edge.
  const edge = wound.outline.find(({ id }) => id === flight.edgeId) as PorchEdge
  const length = edgeLength(wound.outline, edge)
  const intervals = intervalsOfSolids(wound, flight, context)
  const others = wound.steps.filter(({ id, edgeId }) => id !== flight.id && edgeId === edge.id)
  const isFree = (position: number): boolean => {
    const there = { ...flight, position }
    return (
      flightLiesWithin(there, length) &&
      solidMetAt(position, intervals) === undefined &&
      !others.some((other) => flightsOverlap(there, other))
    )
  }
  if (isFree(flight.position)) return { flight }

  const besideOthers = others.flatMap((other) => {
    const apart = (other.width + flight.width) / 2
    return [other.position - apart, other.position + apart]
  })
  const edgeEnds = [flight.width / 2, length - flight.width / 2]
  const flush = [...intervals.flatMap(({ start, end }) => [start, end]), ...besideOthers]
  const position = nearestTo(flight.position, [...flush, ...edgeEnds].filter(isFree))
  const met = solidMetAt(flight.position, intervals)
  return {
    flight: position === undefined ? undefined : { ...flight, position },
    ...(met && { met }),
  }
}
