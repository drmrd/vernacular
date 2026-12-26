import { expect } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch, PorchCheekWalls, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import type { RoofPoint } from '../roof/roof-body'
import { porchLevels } from './porch-levels'
import { SAMPLE_PORCH_CONTEXT, sampleFlight, samplePorch } from './porch-samples-test-support'
import { porchFlights, type PorchFlight } from './porch-steps'

export const GRADE_MM = SAMPLE_PORCH_CONTEXT.gradeElevation
/** Where the faces of the two walls of the sample flight stand, 200 thick each. */
const WALL_FACES_X_MM = {
  startOuter: 2400,
  startInner: 2600,
  endInner: 3400,
  endOuter: 3600,
}
const WALL_THICKNESS_MM = 200
export const RUN_MM = 840
const TREAD_DEPTH_MM = 280
const RISER_HEIGHT_MM = 187.5
const FLIGHT_POSITION_MM = 3000
const WALL_HEIGHT_MM = 200
/** Where a sloped wall 200 high stops being level: its height in risers, times the tread depth. */
export const SLOPE_STARTS_MM = (WALL_HEIGHT_MM / RISER_HEIGHT_MM) * TREAD_DEPTH_MM
export const SLOPED: PorchCheekWalls = {
  top: 'sloped',
  height: WALL_HEIGHT_MM,
  thickness: WALL_THICKNESS_MM,
}

export const about = (value: number): number =>
  expect.closeTo(value, -Math.log10(LENGTH_TOLERANCE_MM))

/** A rectangle across a flight on the south edge, in the corner order of a tread. */
export function across([fromX, toX]: [number, number], near: number, far: number): Point[] {
  return [
    { x: about(fromX), y: about(-near) },
    { x: about(fromX), y: about(-far) },
    { x: about(toX), y: about(-far) },
    { x: about(toX), y: about(-near) },
  ]
}

/** A top line at `x`, given as [distance out from the south edge, height] pairs. */
export function faceAt(x: number, stations: [number, number][]): RoofPoint[] {
  return stations.map(([out, height]) => ({ x: about(x), y: about(-out), height: about(height) }))
}

/** The top lines of the walls of the sample flight, 200 thick, both with the same stations. */
export function sampleLines(stations: [number, number][]) {
  const { startOuter, startInner, endInner, endOuter } = WALL_FACES_X_MM
  return [
    { startFace: faceAt(startOuter, stations), endFace: faceAt(startInner, stations) },
    { startFace: faceAt(endInner, stations), endFace: faceAt(endOuter, stations) },
  ]
}

export const topLines = ({ cheekWalls }: PorchFlight) =>
  cheekWalls.map(({ startFace, endFace }) => ({ startFace, endFace }))

export const extent = (values: number[]) => [Math.min(...values), Math.max(...values)]

export const treadsAcross = ({ treads }: PorchFlight) =>
  extent(treads.flatMap(({ corners }) => corners.map(({ x }) => x)))

export function flightOf(porch: Porch, gradeElevation = GRADE_MM): PorchFlight {
  const context = { floor: SAMPLE_PORCH_CONTEXT.floor, gradeElevation }
  const [flight] = porchFlights(porch, porchLevels(porch, context))
  if (!flight) throw new Error('expected a flight')
  return flight
}

/** The sample porch with its flight in stone between sloped walls, unless changed. */
export function walled(changes: Partial<PorchSteps> = {}, porch: Partial<Porch> = {}): Porch {
  const flight = sampleFlight('front-steps', 'south', FLIGHT_POSITION_MM)
  const steps = [{ ...flight, material: 'stone', cheekWalls: SLOPED, ...changes }]
  return samplePorch({ ...porch, steps })
}

/** The same porch with no walls stored on its flight. */
export function unwalled(porch: Porch): Porch {
  const steps = porch.steps.map((flight) => {
    const plain = { ...flight }
    delete plain.cheekWalls
    return plain
  })
  return { ...porch, steps }
}
