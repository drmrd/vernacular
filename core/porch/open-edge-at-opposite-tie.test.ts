import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import { openEdgeAt } from './open-edge-at'
import { EVERY_STORED_FORM, sampleFlight, samplePorch } from './porch-samples-test-support'

const NARROW_WIDTH_MM = 982
const DEEP_MM = 2991
const SAMPLE_WIDTH_MM = 6000
const SAMPLE_DEPTH_MM = 2400
const TOLERANCE_MM = 600

/** A point 491 mm from each of the two long sides, and 656 mm from the south side. */
const MIDWAY = { x: NARROW_WIDTH_MM / 2, y: 656 }

/**
 * The sample porch narrowed to 982 mm and deepened to 2991 mm, its side edges renamed. The two
 * long sides are open, face each other, and share no corner; the south side is out of reach of
 * `MIDWAY` and the north side is attached.
 */
function narrowPorch(eastId: string, westId: string, steps: Porch['steps'] = []): Porch {
  const base = samplePorch({ steps: [] })
  const renamed: Record<string, string> = { east: eastId, west: westId }
  const outline = base.outline.map((edge) => ({
    ...edge,
    id: renamed[edge.id] ?? edge.id,
    start: {
      x: edge.start.x === SAMPLE_WIDTH_MM ? NARROW_WIDTH_MM : edge.start.x,
      y: edge.start.y === SAMPLE_DEPTH_MM ? DEEP_MM : edge.start.y,
    },
  }))
  return { ...base, outline, steps }
}

/** A flight that fills the whole of a side, so the side holds no more. */
function flightFillingTheSide(edgeId: string): Porch['steps'][number] {
  return { ...sampleFlight(`${edgeId}-steps`, edgeId, DEEP_MM / 2), width: DEEP_MM }
}

describe('openEdgeAt for a point as near one open edge as the opposite one', () => {
  it.each(EVERY_STORED_FORM)(
    'gives the edge whose id sorts first, the east side here, stored %s',
    (_form, form) => {
      expect(openEdgeAt(form(narrowPorch('east', 'west')), MIDWAY, TOLERANCE_MM)).toEqual({
        edgeId: 'east',
        position: MIDWAY.y,
      })
    },
  )

  it.each(EVERY_STORED_FORM)(
    'gives the edge whose id sorts first, the west side here, stored %s',
    (_form, form) => {
      expect(openEdgeAt(form(narrowPorch('right', 'left')), MIDWAY, TOLERANCE_MM)).toEqual({
        edgeId: 'left',
        position: DEEP_MM - MIDWAY.y,
      })
    },
  )

  it.each(EVERY_STORED_FORM)(
    'gives the edge with room even when the other id sorts first, stored %s',
    (_form, form) => {
      const porch = narrowPorch('east', 'west', [flightFillingTheSide('east')])
      expect(openEdgeAt(form(porch), MIDWAY, TOLERANCE_MM)).toEqual({
        edgeId: 'west',
        position: DEEP_MM - MIDWAY.y,
      })
    },
  )
})
