import { expect } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchLevels } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT } from './porch-samples-test-support'
import { porchFlights, type PorchFlight } from './porch-steps'

export const GRADE_MM = SAMPLE_PORCH_CONTEXT.gradeElevation
export const DECIMAL_PLACES = -Math.log10(LENGTH_TOLERANCE_MM)

export const about = (value: number): number => expect.closeTo(value, DECIMAL_PLACES)

/** A rectangle across a flight on the south edge, in the corner order of a tread. */
export function across([fromX, toX]: [number, number], near: number, far: number): Point[] {
  return [
    { x: about(fromX), y: about(-near) },
    { x: about(fromX), y: about(-far) },
    { x: about(toX), y: about(-far) },
    { x: about(toX), y: about(-near) },
  ]
}

/** The first flight of a porch, derived on the floor of the sample porch. */
export function flightOf(porch: Porch, gradeElevation = GRADE_MM): PorchFlight {
  const context = { floor: SAMPLE_PORCH_CONTEXT.floor, gradeElevation }
  const [flight] = porchFlights(porch, porchLevels(porch, context))
  if (!flight) throw new Error('expected a flight')
  return flight
}
