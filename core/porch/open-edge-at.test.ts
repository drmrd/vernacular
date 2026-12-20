import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { freeOpenEdgeSegments, openEdgeAt } from './open-edge-at'
import {
  SAMPLE_PORCH_LENGTH_MM,
  clockwiseForm,
  porchWithFlightOnEveryOpenSide,
  samplePorch,
} from './porch-samples-test-support'
import { rotatedPorchWithFlightAt } from './porch-steps-test-support'

const TOLERANCE_MM = 50
const PORCH_DEPTH_MM = 2400
const TURN_DEGREES = 30
const HALF_TURN_DEGREES = 180

/**
 * The sample porch runs counterclockwise from the origin: south (0,0) to (6000,0), east to
 * (6000,2400), the attached north edge back to (0,2400), then west. The house stands to the
 * north, so "outside" the open south edge is negative y.
 */
const SOUTH_START: Point = { x: 0, y: 0 }
const SOUTH_END: Point = { x: SAMPLE_PORCH_LENGTH_MM, y: 0 }
const EAST_END: Point = { x: SAMPLE_PORCH_LENGTH_MM, y: PORCH_DEPTH_MM }
const WEST_START: Point = { x: 0, y: PORCH_DEPTH_MM }

const BOTH_WINDINGS: readonly [string, (porch: Porch) => Porch][] = [
  ['counterclockwise', (porch) => porch],
  ['clockwise', clockwiseForm],
]

function turned(point: Point, degrees: number): Point {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  return {
    x: point.x * Math.cos(radians) - point.y * Math.sin(radians),
    y: point.x * Math.sin(radians) + point.y * Math.cos(radians),
  }
}

describe('openEdgeAt', () => {
  it.each(BOTH_WINDINGS)(
    'gives the edge opposite the wall and the distance from its start for a point just outside it, stored %s',
    (_winding, form) => {
      expect(openEdgeAt(form(samplePorch()), { x: 2000, y: -20 }, TOLERANCE_MM)).toEqual({
        edgeId: 'south',
        position: 2000,
      })
    },
  )

  it('finds the same edge for a point the same distance inside the deck', () => {
    expect(openEdgeAt(samplePorch(), { x: 2000, y: 20 }, TOLERANCE_MM)).toEqual({
      edgeId: 'south',
      position: 2000,
    })
  })

  it.each(BOTH_WINDINGS)(
    'measures the distance along the counterclockwise outline for a side edge, stored %s',
    (_winding, form) => {
      expect(openEdgeAt(form(samplePorch()), { x: 6020, y: 700 }, TOLERANCE_MM)).toEqual({
        edgeId: 'east',
        position: 700,
      })
    },
  )

  it.each(BOTH_WINDINGS)(
    'gives the west edge its distance from the corner where it starts, stored %s',
    (_winding, form) => {
      expect(openEdgeAt(form(samplePorch()), { x: -20, y: 2000 }, TOLERANCE_MM)).toEqual({
        edgeId: 'west',
        position: 400,
      })
    },
  )

  it('gives nothing for a point on the attached edge', () => {
    expect(openEdgeAt(samplePorch(), { x: 2000, y: PORCH_DEPTH_MM }, TOLERANCE_MM)).toBeUndefined()
  })

  it('gives nothing for a point just outside the attached edge', () => {
    expect(
      openEdgeAt(samplePorch(), { x: 2000, y: PORCH_DEPTH_MM + 20 }, TOLERANCE_MM),
    ).toBeUndefined()
  })

  it('gives nothing for a point 200 mm from every edge', () => {
    expect(openEdgeAt(samplePorch(), { x: 2000, y: -200 }, TOLERANCE_MM)).toBeUndefined()
  })

  it('gives nothing for a point farther than the tolerance from the edge', () => {
    expect(openEdgeAt(samplePorch(), { x: 2000, y: -60 }, TOLERANCE_MM)).toBeUndefined()
  })

  it('gives nothing for a point in the middle of the deck', () => {
    expect(openEdgeAt(samplePorch(), { x: 3000, y: 1200 }, TOLERANCE_MM)).toBeUndefined()
  })

  it('gives the nearer edge for a point near a corner, on either side of it', () => {
    const porch = samplePorch()
    expect(openEdgeAt(porch, { x: 5990, y: -5 }, TOLERANCE_MM)).toEqual({
      edgeId: 'south',
      position: 5990,
    })
    expect(openEdgeAt(porch, { x: 6010, y: 5 }, TOLERANCE_MM)).toEqual({
      edgeId: 'east',
      position: 5,
    })
  })

  it('gives one stable answer for a point exactly on a corner of two open edges', () => {
    const answers = BOTH_WINDINGS.flatMap(([, form]) => [
      openEdgeAt(form(samplePorch()), SOUTH_END, TOLERANCE_MM),
      openEdgeAt(form(samplePorch()), SOUTH_END, TOLERANCE_MM),
    ])
    expect([
      { edgeId: 'south', position: SAMPLE_PORCH_LENGTH_MM },
      { edgeId: 'east', position: 0 },
    ]).toContainEqual(answers[0])
    for (const answer of answers) expect(answer).toEqual(answers[0])
  })

  it('gives the open edge for a point exactly on a corner it shares with the attached edge', () => {
    expect(openEdgeAt(samplePorch(), EAST_END, TOLERANCE_MM)).toEqual({
      edgeId: 'east',
      position: PORCH_DEPTH_MM,
    })
    expect(openEdgeAt(samplePorch(), WEST_START, TOLERANCE_MM)).toEqual({
      edgeId: 'west',
      position: 0,
    })
  })

  it('finds the edge opposite the wall on a porch turned 30 degrees', () => {
    const porch = rotatedPorchWithFlightAt(samplePorch(), TURN_DEGREES, 3000)
    const found = openEdgeAt(porch, turned({ x: 2000, y: -20 }, TURN_DEGREES), TOLERANCE_MM)
    expect(found?.edgeId).toBe('south')
    expect(found?.position).toBeCloseTo(2000, 6)
  })

  it('gives nothing on a porch turned 30 degrees for a point 200 mm from its edges', () => {
    const porch = rotatedPorchWithFlightAt(samplePorch(), TURN_DEGREES, 3000)
    expect(
      openEdgeAt(porch, turned({ x: 2000, y: -200 }, TURN_DEGREES), TOLERANCE_MM),
    ).toBeUndefined()
  })
})

describe('freeOpenEdgeSegments', () => {
  it('lists each open edge as a segment from its start to its end', () => {
    const porch = samplePorch({ steps: [] })
    expect(freeOpenEdgeSegments(porch)).toEqual([
      [SOUTH_START, SOUTH_END],
      [SOUTH_END, EAST_END],
      [WEST_START, SOUTH_START],
    ])
  })

  it('lists an edge that holds one flight and still has room for another', () => {
    expect(freeOpenEdgeSegments(samplePorch())).toContainEqual([SOUTH_START, SOUTH_END])
  })

  it('leaves out the attached edge', () => {
    const segments = freeOpenEdgeSegments(samplePorch({ steps: [] }))
    expect(segments).not.toContainEqual([EAST_END, WEST_START])
    expect(segments).toHaveLength(3)
  })

  it('leaves out an edge whose flight fills it', () => {
    const [flight] = samplePorch().steps
    const porch = samplePorch({
      steps: flight === undefined ? [] : [{ ...flight, width: SAMPLE_PORCH_LENGTH_MM }],
    })
    expect(freeOpenEdgeSegments(porch)).toEqual([
      [SOUTH_END, EAST_END],
      [WEST_START, SOUTH_START],
    ])
  })

  it('leaves out edges whose gaps are too narrow for another flight', () => {
    expect(freeOpenEdgeSegments(porchWithFlightOnEveryOpenSide())).toEqual([
      [SOUTH_START, SOUTH_END],
    ])
  })

  it('lists the same edges for the porch stored clockwise', () => {
    const key = (segment: readonly [Point, Point]): string => JSON.stringify(segment)
    const listed = (porch: Porch): string[] => freeOpenEdgeSegments(porch).map(key).sort()
    expect(listed(clockwiseForm(samplePorch()))).toEqual(listed(samplePorch()))
  })
})
