import { describe, expect, it } from 'vitest'

import { createWall } from '../../core'
import { dot, leftNormal, subtract } from '../../core/geometry/vector'
import type { Porch, PorchSupports } from '../../core/model/porch'
import { withAttachedEdges } from '../../core/porch/porch-attachment'
import {
  entryBayPorch,
  insideCornerPorch,
  SAMPLE_SUPPORTS,
  wrapAroundPorch,
} from '../../core/porch/porch-inside-corner-samples-test-support'
import {
  porchWithFlightOnEveryOpenSide,
  porchWithoutSupports,
  sampleFlight,
  samplePorch,
} from '../../core/porch/porch-samples-test-support'

import { buildPorchDeck } from './porch-deck-builder'
import {
  planFacing,
  planVerticesOf,
  porchNodeOf,
  type PlanTriangle,
} from './porch-node-test-support'
import { deckAndApronFacesOf, pierFacesOf, pierLeadsOver } from './porch-pier-lead-test-support'
import { RecordingProvider } from './recording-provider-test-support'
import { meshesOf } from './wall-test-support'

/** A 24-bit depth buffer with its near plane at 100 mm tells planes this far apart at 90 m. */
const CLEAR_MM = 5
const NEAR_EDGE_MM = 50
const RAISED_PIER_HEIGHT_MM = 750
const NARROW_PIER_WIDTH_MM = 20
const SLIM_PIER_WIDTH_MM = 150
const BROAD_PIER_WIDTH_MM = 600
/** The column line of a deck 2400 mm deep refuses a wider pier. */
const WIDEST_PIER_WIDTH_MM = 1200
/** Puts the pier beside the flight one pier width from the pier at the corner, face to face. */
const FLIGHT_BESIDE_A_CORNER_MM = 1200
const CANT_MM = 1200
const TURN_RADIANS = Math.PI / 6
const WALL_LINE_Y_MM = 2400
const HOUSE_WIDTH_MM = 6000
const HOUSE_WALL_THICKNESS_MM = 200
const PORCH_PAST_THE_HOUSE_MM = 1500

const withSupports = (porch: Porch, overrides: Partial<PorchSupports>): Porch => ({
  ...porch,
  supports: { ...SAMPLE_SUPPORTS, ...porch.supports, ...overrides },
})

const turned = (porch: Porch): Porch => ({
  ...porch,
  outline: porch.outline.map((edge) => ({
    ...edge,
    start: {
      x: edge.start.x * Math.cos(TURN_RADIANS) - edge.start.y * Math.sin(TURN_RADIANS),
      y: edge.start.x * Math.sin(TURN_RADIANS) + edge.start.y * Math.cos(TURN_RADIANS),
    },
  })),
})

const withCantedCorner = (porch: Porch): Porch => ({
  ...porch,
  outline: porch.outline.flatMap((edge) =>
    edge.id === 'east'
      ? [
          { ...edge, id: 'cant', start: { x: edge.start.x - CANT_MM, y: edge.start.y } },
          { ...edge, start: { x: edge.start.x, y: edge.start.y + CANT_MM } },
        ]
      : [edge],
  ),
})

/** The sample porch 9 m wide, its back on the face of a wall of a 6 m house that leaves both ends open. */
const widerThanTheHouse = (): Porch => {
  const porch = samplePorch()
  const wallLineY = WALL_LINE_Y_MM + HOUSE_WALL_THICKNESS_MM / 2
  const houseWall = createWall(
    { x: 0, y: wallLineY },
    { x: HOUSE_WIDTH_MM, y: wallLineY },
    { id: 'house', thickness: HOUSE_WALL_THICKNESS_MM },
  )
  const widened = porch.outline.map(({ id, start }) => ({
    id,
    start: {
      x: start.x === 0 ? -PORCH_PAST_THE_HOUSE_MM : HOUSE_WIDTH_MM + PORCH_PAST_THE_HOUSE_MM,
      y: start.y,
    },
  }))
  return { ...porch, outline: withAttachedEdges(widened, [houseWall]) }
}

const CASES: readonly (readonly [string, Porch])[] = [
  ['straight runs, outside corners, and steps in front', samplePorch()],
  ['steps in front of each open side', porchWithFlightOnEveryOpenSide()],
  [
    'two piers side by side at a corner',
    samplePorch({ steps: [sampleFlight('front-steps', 'south', FLIGHT_BESIDE_A_CORNER_MM)] }),
  ],
  ['a beam that bears on a ledger at the wall', samplePorch({ wallTie: 'ledger' })],
  ['an inside corner between two arms', insideCornerPorch()],
  ['a projecting bay', entryBayPorch()],
  ['a wrap-around', wrapAroundPorch()],
  ['an attached edge that runs past both ends of the house', widerThanTheHouse()],
  ['an outline turned off the axes', turned(samplePorch())],
  ['a canted corner', withCantedCorner(samplePorch())],
  ['narrow piers', withSupports(samplePorch(), { pierWidth: NARROW_PIER_WIDTH_MM })],
  ['slim piers', withSupports(samplePorch(), { pierWidth: SLIM_PIER_WIDTH_MM })],
  ['broad piers', withSupports(samplePorch(), { pierWidth: BROAD_PIER_WIDTH_MM })],
  [
    'the widest piers the deck holds',
    withSupports(samplePorch(), { pierWidth: WIDEST_PIER_WIDTH_MM }),
  ],
]

/** Whether a face runs along an attached edge, which the house may cover for only part of its length. */
const runsAlongAnAttachedEdge = (porch: Porch, face: PlanTriangle): boolean =>
  porch.outline.some((edge, index) => {
    const end = porch.outline[(index + 1) % porch.outline.length]!.start
    const inward = leftNormal(edge.start, end)
    return (
      edge.kind === 'attached' &&
      dot(planFacing(face.normal), inward) < 0 &&
      face.corners.every(
        (corner) => Math.abs(dot(subtract(corner, edge.start), inward)) < NEAR_EDGE_MM,
      )
    )
  })

/**
 * How far each pier face stands clear of the sheets it overlaps: in front of the sheets on the open
 * edges, and on either side of the sheets on an attached edge.
 */
const pierClearances = (porch: Porch): number[] => {
  const node = porchNodeOf(porch)
  const piers = pierFacesOf(node)
  const sheets = deckAndApronFacesOf(node)
  const attached = sheets.filter((face) => runsAlongAnAttachedEdge(porch, face))
  const open = sheets.filter((face) => !attached.includes(face))
  return [...pierLeadsOver(piers, open), ...pierLeadsOver(piers, attached).map(Math.abs)]
}

/** The clearance to the sheet whose plane is nearest, below 0 when that sheet stands in front. */
const nearestOf = (clearances: number[]): number =>
  clearances.reduce(
    (nearest, clearance) => (Math.abs(clearance) < Math.abs(nearest) ? clearance : nearest),
    Infinity,
  )

describe.each(CASES)('the piers of a porch with %s', (_name, porch) => {
  it('keep clear of the apron planes when they stop under the deck', () => {
    const clearances = pierClearances(withSupports(porch, { pierHeight: 0 }))

    expect(clearances).not.toHaveLength(0)
    expect(nearestOf(clearances)).toBeGreaterThanOrEqual(CLEAR_MM)
  })

  it('keep clear of the apron planes and the deck sides when they rise above the deck', () => {
    const clearances = pierClearances(withSupports(porch, { pierHeight: RAISED_PIER_HEIGHT_MM }))

    expect(clearances).not.toHaveLength(0)
    expect(nearestOf(clearances)).toBeGreaterThanOrEqual(CLEAR_MM)
  })
})

const deckExtentOf = (porch: Porch): { west: number; south: number; north: number } => {
  const [top] = meshesOf(buildPorchDeck(porchNodeOf(porch), new RecordingProvider()))
  const vertices = planVerticesOf(top!)
  return {
    west: Math.min(...vertices.map(({ x }) => x)),
    south: Math.min(...vertices.map(({ y }) => y)),
    north: Math.max(...vertices.map(({ y }) => y)),
  }
}

describe('the drawn edge of the deck', () => {
  it('stands behind raised piers on the open sides and past the wall line on the attached side', () => {
    const { west, south, north } = deckExtentOf(
      withSupports(samplePorch(), { pierHeight: RAISED_PIER_HEIGHT_MM }),
    )

    expect(west).toBeGreaterThanOrEqual(CLEAR_MM)
    expect(south).toBeGreaterThanOrEqual(CLEAR_MM)
    expect(north).toBeGreaterThanOrEqual(WALL_LINE_Y_MM + CLEAR_MM)
  })

  it.each([
    ['over piers that stop under it', samplePorch()],
    ['with no piers', porchWithoutSupports()],
  ])('follows the plan outline %s', (_name, porch) => {
    expect(deckExtentOf(porch)).toEqual({ west: 0, south: 0, north: WALL_LINE_Y_MM })
  })
})

describe('the plan outline of the deck', () => {
  it('keeps the corners of the porch when its piers rise above the deck', () => {
    const porch = withSupports(samplePorch(), { pierHeight: RAISED_PIER_HEIGHT_MM })

    expect(porchNodeOf(porch).deck!.outline).toEqual(porch.outline.map((edge) => edge.start))
  })
})
