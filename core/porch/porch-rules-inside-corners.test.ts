import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import {
  entryBayPorch,
  insideCornerPorch,
  SAMPLE_SUPPORTS,
  threeSidedPorch,
  wrapAroundPorch,
} from './porch-inside-corner-samples-test-support'
import { acceptedPorch, checkedPorch } from './porch-rules'
import { clockwiseForm, sampleFlight } from './porch-samples-test-support'

const NARROW_ARM_MM = 250

interface InsideCornerSample {
  name: string
  porch: () => Porch
  openEdgeId: string
  attachedEdgeId: string
  /** The middle of the open edge, where a flight of the standard width fits. */
  middleOfOpenEdge: number
}

const SAMPLES: InsideCornerSample[] = [
  {
    name: 'a wrap-around porch',
    porch: wrapAroundPorch,
    openEdgeId: 'south',
    attachedEdgeId: 'south-wall',
    middleOfOpenEdge: 6000,
  },
  {
    name: 'a porch around three sides',
    porch: threeSidedPorch,
    openEdgeId: 'south',
    attachedEdgeId: 'south-wall',
    middleOfOpenEdge: 7000,
  },
  {
    name: 'a porch in the angle of an L-shaped house',
    porch: insideCornerPorch,
    openEdgeId: 'south',
    attachedEdgeId: 'main-wall',
    middleOfOpenEdge: 1500,
  },
  {
    name: 'a porch with an entry bay',
    porch: entryBayPorch,
    openEdgeId: 'front-west',
    attachedEdgeId: 'wall',
    middleOfOpenEdge: 1500,
  },
]

function withoutRoof(porch: Porch): Porch {
  const bare = { ...porch }
  delete bare.roof
  return bare
}

function withSupports(porch: Porch): Porch {
  return { ...porch, supports: SAMPLE_SUPPORTS }
}

function withFlight(porch: Porch, edgeId: string, position: number): Porch {
  return { ...porch, steps: [sampleFlight('steps-1', edgeId, position)] }
}

/** The sample with its outline replaced by open edges through these corners. */
function porchThrough(corners: readonly Point[]): Porch {
  const outline: PorchEdge[] = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'open',
  }))
  return withoutRoof({ ...wrapAroundPorch(), outline })
}

function narrowArmPorch(): Porch {
  return porchThrough([
    { x: 0, y: 0 },
    { x: 6000, y: 0 },
    { x: 6000, y: NARROW_ARM_MM },
    { x: 2000, y: NARROW_ARM_MM },
    { x: 2000, y: 3000 },
    { x: 0, y: 3000 },
  ])
}

const FIGURE_OF_EIGHT: Point[] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 2000, y: 3000 },
  { x: 2000, y: -2000 },
  { x: 0, y: -2000 },
]

const OBLIQUE_WEST_EDGE: Point[] = [
  { x: -2000, y: -2000 },
  { x: 10000, y: -2000 },
  { x: 10000, y: 0 },
  { x: 0, y: 0 },
  { x: 0, y: 6000 },
  { x: -1500, y: 6000 },
]

describe('checkedPorch of a porch with inside corners', () => {
  describe.each(SAMPLES)('$name', ({ porch, openEdgeId, attachedEdgeId, middleOfOpenEdge }) => {
    it.each([
      ['with a roof', porch()],
      ['with no roof', withoutRoof(porch())],
      ['with a roof and supports', withSupports(porch())],
      ['with no roof and supports', withSupports(withoutRoof(porch()))],
    ])('is accepted %s', (_name, sample) => {
      expect(checkedPorch(sample)).toEqual(sample)
    })

    it('is accepted when stored clockwise, and comes back counterclockwise', () => {
      const sample = withFlight(porch(), openEdgeId, middleOfOpenEdge)

      expect(checkedPorch(clockwiseForm(sample))).toEqual(sample)
    })

    it('is accepted with a flight on an open edge', () => {
      const sample = withFlight(porch(), openEdgeId, middleOfOpenEdge)

      expect(acceptedPorch(sample)).toEqual(sample)
    })

    it('is refused with a flight on an attached edge', () => {
      const sample = withFlight(porch(), attachedEdgeId, middleOfOpenEdge)

      expect(() => checkedPorch(sample)).toThrow(/attached/i)
    })
  })

  it('refuses an outline that crosses itself', () => {
    expect(() => checkedPorch(porchThrough(FIGURE_OF_EIGHT))).toThrow(
      'A porch outline must not cross itself',
    )
  })

  it('refuses an outline with an inside corner and an oblique edge', () => {
    expect(() => checkedPorch(porchThrough(OBLIQUE_WEST_EDGE))).toThrow(
      'A porch outline with an inside corner must have square corners',
    )
  })

  it('refuses an outline with an inside corner and no open edge', () => {
    const sample = wrapAroundPorch()
    const attached = {
      ...sample,
      outline: sample.outline.map((edge) => ({ ...edge, kind: 'attached' as const })),
    }

    expect(() => checkedPorch(attached)).toThrow(/at least one open edge/)
  })

  it('refuses an arm 250 mm wide when the piers are 300 mm wide', () => {
    expect(() => checkedPorch(withSupports(narrowArmPorch()))).toThrow(/column line/i)
  })

  it('accepts the same narrow arm when the porch has no supports', () => {
    const sample = narrowArmPorch()

    expect(checkedPorch(sample)).toEqual(sample)
  })
})
