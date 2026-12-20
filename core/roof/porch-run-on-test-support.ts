import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import { joinedSamplePorch } from './joined-roof-samples-test-support'
import { placedRoofBodies, type PlacedRoofBody } from './placed-roof-bodies'

/** A project with floors, as the placement of roof bodies reads it. */
type Building = Pick<Project, 'floors'>

/** The base roof of a run-on body; undefined for a body that is not a run-on. */
export function runOnOf(placed: PlacedRoofBody): unknown {
  return 'runOnOf' in placed ? placed.runOnOf : undefined
}

/** The placed bodies of the porch, base bodies and run-ons, in pass order. */
export function porchBodiesOf(building: Building, porch: Porch): PlacedRoofBody[] {
  return placedRoofBodies(building).filter(({ source }) => source === porch)
}

/** The bodies of the porch that are not run-ons, in pass order. */
export function baseBodiesOf(building: Building, porch: Porch): PlacedRoofBody[] {
  return porchBodiesOf(building, porch).filter((placed) => runOnOf(placed) === undefined)
}

/** The run-on bodies of the porch, in pass order. */
export function runOnsOf(building: Building, porch: Porch): PlacedRoofBody[] {
  return porchBodiesOf(building, porch).filter((placed) => runOnOf(placed) !== undefined)
}

/** The corners of the outline of the roof as "x,y" text, in sorted order. */
export function cornersOf(roof: Pick<Roof, 'outline'>): string[] {
  return roof.outline.map(({ start }) => `${start.x},${start.y}`).sort()
}

/** The sides of a rectangle in plan millimeters. */
export interface Bounds {
  west: number
  south: number
  east: number
  north: number
}

/** The corners of a rectangle as sorted "x,y" text. */
export function rectangle({ west, south, east, north }: Bounds): string[] {
  return [`${west},${south}`, `${east},${south}`, `${east},${north}`, `${west},${north}`].sort()
}

/** The corners of every run-on body of the porch, one sorted list for each, in a sorted order. */
export function runOnCornersOf(building: Building, porch: Porch): string[][] {
  return runOnsOf(building, porch)
    .map(({ body }) => cornersOf(body.roof))
    .sort((first, second) => first.join(' ').localeCompare(second.join(' ')))
}

/** The start and end of each abutting edge of the roof, in outline order. */
export function abuttingSidesOf(roof: Roof): [Point, Point][] {
  return roof.outline.flatMap((edge, index): [Point, Point][] => {
    const next = roof.outline[(index + 1) % roof.outline.length]
    return edge.kind === 'abutting' && next !== undefined ? [[edge.start, next.start]] : []
  })
}

/** The porch with the given roof plate height removed, so its roof takes the wall height. */
export function withoutPlateHeight(porch: Porch): Porch {
  const wallHeight = { ...porch }
  delete wallHeight.plateHeight
  return wallHeight
}

const STRAIGHT_PORCH_DEPTH_MM = 2000
/** The plate height of the straight porches of the samples, as the wrap-around porch has it. */
const STRAIGHT_PORCH_PLATE_MM = 2400

/**
 * A straight porch 2000 deep along the south wall of the sample house, from `west` to `east` in x,
 * with the plate at 2400. It is flush with the house corner at x = 0 when `west` is 0 and with the
 * one at x = 10000 when `east` is 10000.
 */
export function straightPorch(west: number, east: number): Porch {
  const sample = joinedSamplePorch({ plateHeight: STRAIGHT_PORCH_PLATE_MM })
  const corners = [
    { x: west, y: -STRAIGHT_PORCH_DEPTH_MM },
    { x: east, y: -STRAIGHT_PORCH_DEPTH_MM },
    { x: east, y: 0 },
    { x: west, y: 0 },
  ]
  return {
    ...sample,
    outline: sample.outline.map((edge, index) => ({
      ...edge,
      start: corners[index] ?? edge.start,
    })),
  }
}
