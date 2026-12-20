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
