import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { openEdgeAt } from './open-edge-at'
import { EVERY_STORED_FORM, sampleFlight, samplePorch } from './porch-samples-test-support'

const NARROW_WIDTH_MM = 982
const DEEP_MM = 2991
const SAMPLE_WIDTH_MM = 6000
const SAMPLE_DEPTH_MM = 2400
const TOLERANCE_MM = 600
const RUNS = 300
const SEED = 20261219
const MAX_HALF_MM = 3000

/** A point 491 mm from the south, east, and west sides of the narrow porch. */
const NEAR_THREE_SIDES: Point = { x: NARROW_WIDTH_MM / 2, y: NARROW_WIDTH_MM / 2 }

interface RectangleOptions {
  readonly width: number
  readonly depth: number
  readonly attached?: string
  readonly renamed?: Record<string, string>
  readonly steps?: Porch['steps']
}

/**
 * The sample porch resized to `width` by `depth`, with the edge named by `attached` against the
 * house and the other three open. `renamed` gives edges new ids. The edges run counterclockwise:
 * south, east, north, west.
 */
function rectanglePorch({
  width,
  depth,
  attached = 'north',
  renamed = {},
  steps = [],
}: RectangleOptions): Porch {
  const base = samplePorch({ steps: [] })
  const outline = base.outline.map((edge) => ({
    ...edge,
    id: renamed[edge.id] ?? edge.id,
    kind: edge.id === attached ? ('attached' as const) : ('open' as const),
    start: {
      x: edge.start.x === SAMPLE_WIDTH_MM ? width : edge.start.x,
      y: edge.start.y === SAMPLE_DEPTH_MM ? depth : edge.start.y,
    },
  }))
  return { ...base, outline, steps }
}

/** A flight that fills the whole of a side `length` long, so the side holds no more. */
function flightFillingTheSide(edgeId: string, length: number): Porch['steps'][number] {
  return { ...sampleFlight(`${edgeId}-steps`, edgeId, length / 2), width: length }
}

describe.each(EVERY_STORED_FORM)(
  'openEdgeAt for a point as near three open edges as one another, stored %s',
  (_form, form) => {
    it('gives the edge that starts the run of three, the west side here', () => {
      const porch = rectanglePorch({ width: NARROW_WIDTH_MM, depth: DEEP_MM })

      expect(openEdgeAt(form(porch), NEAR_THREE_SIDES, TOLERANCE_MM)).toEqual({
        edgeId: 'west',
        position: DEEP_MM - NEAR_THREE_SIDES.y,
      })
    })

    it('gives the edge whose id sorts first for the center of a free-standing square', () => {
      const porch = rectanglePorch({
        width: NARROW_WIDTH_MM,
        depth: NARROW_WIDTH_MM,
        attached: 'none',
      })

      expect(openEdgeAt(form(porch), NEAR_THREE_SIDES, TOLERANCE_MM)).toEqual({
        edgeId: 'east',
        position: NEAR_THREE_SIDES.y,
      })
    })

    it.each([
      ['left', 'front', NEAR_THREE_SIDES.x],
      ['front', 'left', DEEP_MM - NEAR_THREE_SIDES.y],
      ['right', 'left', DEEP_MM - NEAR_THREE_SIDES.y],
    ])('gives an edge with room when the %s side has none', (full, edgeId, position) => {
      const porch = rectanglePorch({
        width: NARROW_WIDTH_MM,
        depth: DEEP_MM,
        renamed: { south: 'front', east: 'right', west: 'left' },
        steps: [flightFillingTheSide(full, full === 'front' ? NARROW_WIDTH_MM : DEEP_MM)],
      })

      expect(openEdgeAt(form(porch), NEAR_THREE_SIDES, TOLERANCE_MM)).toEqual({ edgeId, position })
    })
  },
)

interface TiedPoint {
  readonly porch: Porch
  readonly point: Point
  readonly tolerance: number
}

const half = fc.integer({ min: 1, max: MAX_HALF_MM })

/** Half widths, with the half depth equal to the half width in one case of three or so. */
const halves = half.chain((halfWidth) =>
  fc.record({
    halfWidth: fc.constant(halfWidth),
    halfDepth: fc.oneof(half, half, fc.constant(halfWidth)),
  }),
)

/** The side against the house, if any, and the sides whose flight fills them. */
const arrangement = fc.record({
  attached: fc.constantFrom('south', 'east', 'north', 'west', 'none'),
  full: fc.subarray(['south', 'east', 'north', 'west']),
  flipX: fc.boolean(),
  flipY: fc.boolean(),
})

/**
 * A rectangle and a point as near two sides as one another, or near three, or near all four. The
 * point is `reach` from a corner along both axes, and `reach` is at most half of either side, so
 * the two sides at that corner are the nearest, and the opposite sides tie when it is half.
 */
const tiedPoint: fc.Arbitrary<TiedPoint> = fc
  .tuple(halves, arrangement)
  .chain(([{ halfWidth, halfDepth }, layout]) => {
    const farthest = Math.min(halfWidth, halfDepth)
    return fc
      .oneof(fc.integer({ min: 0, max: farthest }), fc.constant(farthest))
      .map((reach): TiedPoint => {
        const width = 2 * halfWidth
        const depth = 2 * halfDepth
        const lengths: Record<string, number> = {
          south: width,
          east: depth,
          north: width,
          west: depth,
        }
        return {
          porch: rectanglePorch({
            width,
            depth,
            attached: layout.attached,
            steps: layout.full
              .filter((edgeId) => edgeId !== layout.attached)
              .map((edgeId) => flightFillingTheSide(edgeId, lengths[edgeId] ?? 0)),
          }),
          point: {
            x: layout.flipX ? width - reach : reach,
            y: layout.flipY ? depth - reach : reach,
          },
          tolerance: Math.max(width, depth),
        }
      })
  })

describe('openEdgeAt for a point as near two, three, or four sides as one another', () => {
  it('finds the same edge however the outline is stored', () => {
    fc.assert(
      fc.property(tiedPoint, ({ porch, point, tolerance }) => {
        const found = openEdgeAt(porch, point, tolerance)
        for (const [form, stored] of EVERY_STORED_FORM) {
          expect(openEdgeAt(stored(porch), point, tolerance), form).toEqual(found)
        }
      }),
      { numRuns: RUNS, seed: SEED },
    )
  })
})
