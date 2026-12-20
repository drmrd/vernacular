import { createWall } from '../model/factories'
import type { Porch, PorchSupports } from '../model/porch'
import type { Wall } from '../model/types'
import { createPorch, type NewPorchEdge } from './create-porch'

const DECK_DROP_MM = 450
const PLATE_HEIGHT_MM = 2400
const ROOF_PITCH = 0.25
const ROOF_OVERHANG_MM = 300
const WALL_THICKNESS_MM = 200
const HALF_TURN_DEGREES = 180

/** The house of the samples: from the origin to (10000, 6000), outer wall faces on those lines. */
export const EXAMPLE_BUILDING_WIDTH_MM = 10000
export const EXAMPLE_BUILDING_DEPTH_MM = 6000

/** Square supports that the column line of every sample outline can hold. */
export const SAMPLE_SUPPORTS: PorchSupports = {
  shape: 'square',
  columnWidth: 150,
  maximumSpacing: 2400,
  pierHeight: 0,
  pierWidth: 300,
}

interface SampleEdge {
  id: string
  x: number
  y: number
  attached?: true
}

function sampleOf(id: string, edges: readonly SampleEdge[], overrides: Partial<Porch>): Porch {
  const porch = createPorch({
    id,
    edges: edges.map(
      ({ id: edgeId, x, y, attached }): NewPorchEdge => ({
        id: edgeId,
        start: { x, y },
        kind: attached === undefined ? 'open' : 'attached',
      }),
    ),
    deckDrop: DECK_DROP_MM,
    plateHeight: PLATE_HEIGHT_MM,
    roof: { pitch: ROOF_PITCH, overhang: ROOF_OVERHANG_MM },
  })
  return { ...porch, ...overrides }
}

/**
 * A porch 2000 deep that wraps the south-west corner of the example building: an L whose south arm
 * runs along the south face and whose west arm runs up the west face.
 */
export function wrapAroundPorch(overrides: Partial<Porch> = {}): Porch {
  return sampleOf(
    'porch-wrap-around',
    [
      { id: 'south', x: -2000, y: -2000 },
      { id: 'east-end', x: 10000, y: -2000 },
      { id: 'south-wall', x: 10000, y: 0, attached: true },
      { id: 'west-wall', x: 0, y: 0, attached: true },
      { id: 'north-end', x: 0, y: 6000 },
      { id: 'west', x: -2000, y: 6000 },
    ],
    overrides,
  )
}

/** A porch around three sides of the example building: a U that opens to the north. */
export function threeSidedPorch(overrides: Partial<Porch> = {}): Porch {
  return sampleOf(
    'porch-three-sided',
    [
      { id: 'south', x: -2000, y: -2000 },
      { id: 'east', x: 12000, y: -2000 },
      { id: 'east-end', x: 12000, y: 6000 },
      { id: 'east-wall', x: 10000, y: 6000, attached: true },
      { id: 'south-wall', x: 10000, y: 0, attached: true },
      { id: 'west-wall', x: 0, y: 0, attached: true },
      { id: 'west-end', x: 0, y: 6000 },
      { id: 'west', x: -2000, y: 6000 },
    ],
    overrides,
  )
}

/**
 * A porch in the angle of an L-shaped house: its main wall runs along y = 0 from x = 0 to 5000 and
 * its wing wall along x = 5000 from y = -4000 to 0. The porch has an inside corner at (3000, -2000)
 * between two open edges.
 */
export function insideCornerPorch(overrides: Partial<Porch> = {}): Porch {
  return sampleOf(
    'porch-inside-corner',
    [
      { id: 'south', x: 0, y: -2000 },
      { id: 'bay-west', x: 3000, y: -2000 },
      { id: 'bay-south', x: 3000, y: -4000 },
      { id: 'wing-wall', x: 5000, y: -4000, attached: true },
      { id: 'main-wall', x: 5000, y: 0, attached: true },
      { id: 'west-end', x: 0, y: 0 },
    ],
    overrides,
  )
}

/** A porch along a south wall with a projecting entry bay of 2000 by 1500 in its front. */
export function entryBayPorch(overrides: Partial<Porch> = {}): Porch {
  return sampleOf(
    'porch-entry-bay',
    [
      { id: 'front-west', x: 0, y: -2000 },
      { id: 'bay-west', x: 3000, y: -2000 },
      { id: 'bay-front', x: 3000, y: -3500 },
      { id: 'bay-east', x: 5000, y: -3500 },
      { id: 'front-east', x: 5000, y: -2000 },
      { id: 'east-end', x: 8000, y: -2000 },
      { id: 'wall', x: 8000, y: 0, attached: true },
      { id: 'west-end', x: 0, y: 0 },
    ],
    overrides,
  )
}

function straightWall(id: string, from: [number, number], to: [number, number]): Wall {
  return createWall(
    { x: from[0], y: from[1] },
    { x: to[0], y: to[1] },
    { id, thickness: WALL_THICKNESS_MM },
  )
}

/**
 * The four walls of the example building. Each runs the whole side, so its outer face lies on x = 0,
 * y = 0, x = 10000, or y = 6000 from corner to corner.
 */
export function exampleBuildingWalls(): Wall[] {
  const near = WALL_THICKNESS_MM / 2
  const farX = EXAMPLE_BUILDING_WIDTH_MM - near
  const farY = EXAMPLE_BUILDING_DEPTH_MM - near
  return [
    straightWall('wall-south', [0, near], [EXAMPLE_BUILDING_WIDTH_MM, near]),
    straightWall('wall-east', [farX, 0], [farX, EXAMPLE_BUILDING_DEPTH_MM]),
    straightWall('wall-north', [EXAMPLE_BUILDING_WIDTH_MM, farY], [0, farY]),
    straightWall('wall-west', [near, EXAMPLE_BUILDING_DEPTH_MM], [near, 0]),
  ]
}

/** The porch turned about the origin by this many degrees. Edge ids, kinds, and flights stay. */
export function turnedAboutOrigin(porch: Porch, degrees: number): Porch {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: {
        x: edge.start.x * cos - edge.start.y * sin,
        y: edge.start.x * sin + edge.start.y * cos,
      },
    })),
  }
}
