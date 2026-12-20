import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { freeOpenEdgeSegments, openEdgeAt } from './open-edge-at'
import {
  SAMPLE_PORCH_LENGTH_MM,
  clockwiseForm,
  porchWithFlightOnEveryOpenSide,
  sampleFlight,
  samplePorch,
} from './porch-samples-test-support'
import { outlineWithSouthLength, rotatedPorchWithFlightAt } from './porch-steps-test-support'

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

const SHORT_EDGE_MM = 800
const SIDE_FLIGHT_POSITION_MM = 600

/** The same porch with its outline stored starting at the edge `shift` places later, same winding. */
function storedFrom(porch: Porch, shift: number): Porch {
  return {
    ...porch,
    outline: [...porch.outline.slice(shift), ...porch.outline.slice(0, shift)],
  }
}

const EVERY_STORED_FORM: readonly [string, (porch: Porch) => Porch][] = BOTH_WINDINGS.flatMap(
  ([winding, form]) =>
    [0, 1, 2, 3].map((shift): [string, (porch: Porch) => Porch] => [
      `${winding} from edge ${shift}`,
      (porch) => storedFrom(form(porch), shift),
    ]),
)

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

  it.each(EVERY_STORED_FORM)(
    'gives the edge that ends at a corner two open edges share, stored %s',
    (_form, form) => {
      const porch = form(samplePorch({ steps: [] }))
      expect(openEdgeAt(porch, SOUTH_END, TOLERANCE_MM)).toEqual({
        edgeId: 'south',
        position: SAMPLE_PORCH_LENGTH_MM,
      })
      expect(openEdgeAt(porch, SOUTH_START, TOLERANCE_MM)).toEqual({
        edgeId: 'west',
        position: PORCH_DEPTH_MM,
      })
    },
  )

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

/**
 * The sample porch with a flight that fills the whole of each named edge, so it holds no more.
 * Each flight is centered on its edge, so storing the outline in another form leaves it in place.
 */
function porchWithFullEdges(...edgeIds: readonly string[]): Porch {
  return samplePorch({
    steps: edgeIds.map((edgeId) => ({
      ...sampleFlight(`${edgeId}-steps`, edgeId, 0),
      position: edgeId === 'south' ? SAMPLE_PORCH_LENGTH_MM / 2 : PORCH_DEPTH_MM / 2,
      width: edgeId === 'south' ? SAMPLE_PORCH_LENGTH_MM : PORCH_DEPTH_MM,
    })),
  })
}

describe.each(EVERY_STORED_FORM)(
  'openEdgeAt at a corner two open edges share, when only one has room for a flight, stored %s',
  (_form, form) => {
    const SOUTH_END_NEIGHBORHOOD: readonly Point[] = [
      { x: SAMPLE_PORCH_LENGTH_MM + 10, y: -5 },
      { x: SAMPLE_PORCH_LENGTH_MM + 40, y: -1 },
      SOUTH_END,
    ]

    it.each(SOUTH_END_NEIGHBORHOOD)(
      'gives the edge with room when the other is full, for the point %j',
      (point) => {
        expect(openEdgeAt(form(porchWithFullEdges('south')), point, TOLERANCE_MM)).toEqual({
          edgeId: 'east',
          position: 0,
        })
      },
    )

    it('gives the edge that ends at the corner when it has room and the other is full', () => {
      expect(openEdgeAt(form(porchWithFullEdges('east')), SOUTH_END, TOLERANCE_MM)).toEqual({
        edgeId: 'south',
        position: SAMPLE_PORCH_LENGTH_MM,
      })
    })

    it('gives the edge that ends at the corner when both have room', () => {
      expect(openEdgeAt(form(samplePorch()), SOUTH_END, TOLERANCE_MM)).toEqual({
        edgeId: 'south',
        position: SAMPLE_PORCH_LENGTH_MM,
      })
    })

    it('gives the edge that ends at the corner when both are full', () => {
      const porch = form(porchWithFullEdges('south', 'east'))
      expect(openEdgeAt(porch, SOUTH_END, TOLERANCE_MM)).toEqual({
        edgeId: 'south',
        position: SAMPLE_PORCH_LENGTH_MM,
      })
    })
  },
)

describe.each(EVERY_STORED_FORM)(
  'openEdgeAt for a point nearer the attached edge than any open edge, stored %s',
  (_form, form) => {
    it.each([5980, 5800])('gives nothing for the point (%d, 2400) at a tolerance of 250', (x) => {
      expect(openEdgeAt(form(samplePorch()), { x, y: PORCH_DEPTH_MM }, 250)).toBeUndefined()
    })

    it('still gives the open edge for a point exactly at the corner it shares with the attached edge', () => {
      expect(openEdgeAt(form(samplePorch()), EAST_END, 250)).toEqual({
        edgeId: 'east',
        position: PORCH_DEPTH_MM,
      })
      expect(openEdgeAt(form(porchWithFullEdges('east')), EAST_END, 250)).toEqual({
        edgeId: 'east',
        position: PORCH_DEPTH_MM,
      })
    })
  },
)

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

  it('lists a 2400 mm edge whose flight at 600 mm leaves just room for another', () => {
    const porch = samplePorch({
      steps: [sampleFlight('side-steps', 'east', SIDE_FLIGHT_POSITION_MM)],
    })
    expect(freeOpenEdgeSegments(porch)).toContainEqual([SOUTH_END, EAST_END])
  })

  it('lists an empty edge shorter than one flight is wide', () => {
    const base = samplePorch({ steps: [] })
    const porch = {
      ...base,
      outline: outlineWithSouthLength(base, SHORT_EDGE_MM),
    }
    expect(freeOpenEdgeSegments(porch)).toContainEqual([SOUTH_START, { x: SHORT_EDGE_MM, y: 0 }])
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
