import { describe, expect, it } from 'vitest'
import { createPorch } from '../porch/create-porch'
import { porchRoof } from '../porch/porch-roof'
import {
  joinedSamplePorch,
  mainRoof,
  roofOfCorners,
  SAMPLE_CEILING_HEIGHT_MM,
  sampleFloor,
} from './joined-roof-samples-test-support'
import { roofBody, type RoofBody } from './roof-body'
import { runOnDistance } from './run-on-distance'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'

const FLOOR = sampleFloor('ground', 0)
const TOLERANCE_DIGITS = 6
const WALL_HEIGHT_RUN_ON_MM = 1500
const MIDDLE_ABOVE_EAVE_RUN_ON_MM = 1300
const HARNESS_RUN_ON_MM = 1000
const THROUGH_THE_RIDGE_RUN_ON_MM = 6400
const RIDGE_CONTACT_RUN_ON_MM = 3000
const NARROW_HIPPED_PORCH_RUN_ON_MM = 500
const RIDGE_CONTACT_TOLERANCE_DIGITS = 3
const FAR_HOUSE_LEFT_MM = 30000
const FAR_HOUSE_RIGHT_MM = 40000
const HARNESS_HOUSE_WIDTH_MM = 6000
const HARNESS_HOUSE_DEPTH_MM = 4000

function bodyOf(roof: Roof | undefined): RoofBody {
  if (roof === undefined) throw new Error('expected a roof')
  return roofBody(roof, FLOOR)
}

function porchBody(overrides: Partial<Porch> = {}): RoofBody {
  return bodyOf(porchRoof(joinedSamplePorch(overrides)))
}

function eaveRectangleRoof(id: string, span: readonly [number, number], depth: number): Roof {
  const [left, right] = span
  return roofOfCorners(id, [
    { point: { x: left, y: 0 }, kind: 'eave' },
    { point: { x: right, y: 0 }, kind: 'eave' },
    { point: { x: right, y: depth }, kind: 'eave' },
    { point: { x: left, y: depth }, kind: 'eave' },
  ])
}

describe('runOnDistance', () => {
  const house = bodyOf(mainRoof())

  it('runs a porch roof at the wall height 1500 mm into the main roof', () => {
    const porch = porchBody({ plateHeight: SAMPLE_CEILING_HEIGHT_MM })

    expect(runOnDistance(porch, 'north', house)).toBeCloseTo(
      WALL_HEIGHT_RUN_ON_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('gives 0 for a porch roof under the main eave', () => {
    expect(runOnDistance(porchBody(), 'north', house)).toBeCloseTo(0, TOLERANCE_DIGITS)
  })

  it('gives 0 for a roof far from the edge', () => {
    const farHouse = bodyOf(
      eaveRectangleRoof(
        'roof-far',
        [FAR_HOUSE_LEFT_MM, FAR_HOUSE_RIGHT_MM],
        HARNESS_HOUSE_DEPTH_MM,
      ),
    )
    const porch = porchBody({ plateHeight: SAMPLE_CEILING_HEIGHT_MM })

    expect(runOnDistance(porch, 'north', farHouse)).toBeCloseTo(0, TOLERANCE_DIGITS)
  })

  it('runs on only as far as the middle of a porch stands above the eave', () => {
    const porch = porchBody({ plateHeight: 2600 })

    expect(runOnDistance(porch, 'north', house)).toBeCloseTo(
      MIDDLE_ABOVE_EAVE_RUN_ON_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('runs a porch 4000 mm wide on a 6000 by 4000 hip 1000 mm into it', () => {
    const hip = bodyOf(
      eaveRectangleRoof('roof-hip', [0, HARNESS_HOUSE_WIDTH_MM], HARNESS_HOUSE_DEPTH_MM),
    )
    const porch = createPorch({
      id: 'porch-harness',
      edges: [
        { id: 'south', start: { x: 1000, y: -2400 } },
        { id: 'east', start: { x: 5000, y: -2400 } },
        { id: 'north', start: { x: 5000, y: 0 }, kind: 'attached' },
        { id: 'west', start: { x: 1000, y: 0 } },
      ],
      deckDrop: 450,
      roof: { pitch: 0.25, overhang: 300 },
    })

    expect(runOnDistance(bodyOf(porchRoof(porch)), 'north', hip)).toBeCloseTo(
      HARNESS_RUN_ON_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('measures a porch whose ridge passes above the house ridge out to the far side of the house footprint', () => {
    const porch = porchBody({
      plateHeight: SAMPLE_CEILING_HEIGHT_MM,
      roof: { pitch: 0.6, overhang: 300 },
    })

    expect(runOnDistance(porch, 'north', house)).toBeCloseTo(
      THROUGH_THE_RIDGE_RUN_ON_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('stops a porch as steep as the house where its ridge meets the house ridge', () => {
    const porch = porchBody({
      plateHeight: SAMPLE_CEILING_HEIGHT_MM,
      roof: { pitch: 0.5, overhang: 300 },
    })

    expect(runOnDistance(porch, 'north', house)).toBeCloseTo(
      RIDGE_CONTACT_RUN_ON_MM,
      TOLERANCE_DIGITS,
    )
  })

  it('stops at the house ridge when the porch ridge is above it by less than the length tolerance', () => {
    const porch = porchBody({
      plateHeight: SAMPLE_CEILING_HEIGHT_MM,
      roof: { pitch: 0.50000001, overhang: 300 },
    })

    expect(runOnDistance(porch, 'north', house)).toBeCloseTo(
      RIDGE_CONTACT_RUN_ON_MM,
      RIDGE_CONTACT_TOLERANCE_DIGITS,
    )
  })

  it('stops a hipped porch 2000 mm wide 500 mm into a hip where its own side planes fall below the hip', () => {
    // Both roofs have their plate at 2700. At the porch middle (x = 3000) its side planes
    // stand 0.25 * 1000 = 250 above the plate, so the porch passes above the house south
    // plane (slope 0.5) only until 0.5 * y = 250, that is y = 500.
    const hip = bodyOf(
      eaveRectangleRoof('roof-hip', [0, HARNESS_HOUSE_WIDTH_MM], HARNESS_HOUSE_DEPTH_MM),
    )
    const porch = createPorch({
      id: 'porch-narrow',
      edges: [
        { id: 'south', start: { x: 2000, y: -2400 } },
        { id: 'east', start: { x: 4000, y: -2400 } },
        { id: 'north', start: { x: 4000, y: 0 }, kind: 'attached' },
        { id: 'west', start: { x: 2000, y: 0 } },
      ],
      deckDrop: 450,
      roof: { pitch: 0.25, overhang: 300 },
    })

    expect(runOnDistance(bodyOf(porchRoof(porch)), 'north', hip)).toBeCloseTo(
      NARROW_HIPPED_PORCH_RUN_ON_MM,
      TOLERANCE_DIGITS,
    )
  })
})
