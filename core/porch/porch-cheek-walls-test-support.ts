import type { Porch, PorchCheekWalls, PorchSteps } from '../model/porch'
import type { RoofPoint } from '../roof/roof-body'
import { about } from './porch-flight-test-support'
import { sampleFlight, samplePorch } from './porch-samples-test-support'
import type { PorchFlight } from './porch-steps'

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

const RAISED_PIER_HEIGHT_MM = 750

/** The walled porch on piers high enough that the solid deck stands behind the outline. */
export function onRaisedPiers(changes: Partial<PorchSteps> = {}): Porch {
  const { supports } = samplePorch()
  if (!supports) throw new Error('expected supports')
  return walled(changes, { supports: { ...supports, pierHeight: RAISED_PIER_HEIGHT_MM } })
}
