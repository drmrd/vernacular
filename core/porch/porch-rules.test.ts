import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM, SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Porch, PorchEdge, PorchSteps, PorchSupports } from '../model/porch'
import type { Point } from '../model/types'
import { acceptedPorch, checkedPorch } from './porch-rules'
import { samplePorch } from './porch-samples-test-support'

const SAMPLE_SOUTH_LENGTH_MM = 6000

/** The porch with its outline replaced by open edges through these corners and no steps. */
function porchThrough(corners: readonly Point[], overrides: Partial<Porch> = {}): Porch {
  const outline: PorchEdge[] = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'open',
  }))
  return samplePorch({ outline, steps: [], ...overrides })
}

function rectangle(width: number, depth: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: depth },
    { x: 0, y: depth },
  ]
}

function withoutRoof(porch: Porch): Porch {
  const bare = { ...porch }
  delete bare.roof
  return bare
}

function sampleFlight(): PorchSteps {
  const [flight] = samplePorch().steps
  if (flight === undefined) throw new Error('The sample porch has no flight of steps')
  return flight
}

function withSupports(overrides: Partial<PorchSupports>): Porch {
  const supports = samplePorch().supports
  if (supports === undefined) throw new Error('The sample porch has no supports')
  return samplePorch({ supports: { ...supports, ...overrides } })
}

function withSteps(...steps: Partial<PorchSteps>[]): Porch {
  return samplePorch({
    steps: steps.map((overrides, index) => ({
      ...sampleFlight(),
      id: `steps-${index}`,
      ...overrides,
    })),
  })
}

function beyondExtentWithoutRoof(): Porch {
  return withoutRoof(porchThrough(rectangle(SUPPORTED_EXTENT_MM + 1, 2400)))
}

function withFirstEdgeId(porch: Porch, id: string): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge, index) => (index === 0 ? { ...edge, id } : edge)),
  }
}

/** The same porch wound clockwise: edges in reverse order, each starting where it used to end. */
function clockwiseForm(porch: Porch): Porch {
  const outline = porch.outline
    .map((edge, index, edges) => ({
      ...edge,
      start: edges[(index + 1) % edges.length]?.start ?? edge.start,
    }))
    .reverse()
  return { ...porch, outline }
}

function starCorners(): Point[] {
  const corners = Array.from({ length: 5 }, (_, index) => {
    const angle = (2 * Math.PI * index) / 5
    return { x: 5000 * Math.cos(angle), y: 5000 * Math.sin(angle) }
  })
  return [0, 2, 4, 1, 3].map((index) => corners[index] ?? { x: 0, y: 0 })
}

/** A sliver triangle whose roof, with a gable on its long side, has no face. */
function porchWithRoofTooThinForAFace(): Porch {
  const porch = porchThrough(
    [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      { x: 500, y: 0.1 },
    ],
    { roof: { pitch: 0.25, overhang: 0 } },
  )
  const [first, ...rest] = porch.outline
  if (first === undefined) throw new Error('The sliver porch has no edges')
  const thin = { ...porch, outline: [{ ...first, roofEdge: 'gable' as const }, ...rest] }
  delete thin.supports
  return thin
}

function everyOpenEdgeGable(): Porch {
  const porch = samplePorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edge.kind === 'open' ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

describe('checkedPorch', () => {
  it('returns the sample porch equal to its input', () => {
    const porch = samplePorch()

    expect(checkedPorch(porch)).toEqual(porch)
  })

  it('winds a clockwise outline back to the sample, a flight in the middle of its edge staying put', () => {
    const sample = samplePorch()

    expect(checkedPorch(clockwiseForm(sample))).toEqual(sample)
  })

  it('moves a flight with a reversed outline so it stays where it was in plan', () => {
    const sample = withSteps({ position: 5000 })
    const clockwise = clockwiseForm(withSteps({ position: 1000 }))

    expect(checkedPorch(clockwise)).toEqual(sample)
  })

  it('accepts a flight that touches both ends of its edge', () => {
    const porch = withSteps({ position: SAMPLE_SOUTH_LENGTH_MM / 2, width: SAMPLE_SOUTH_LENGTH_MM })

    expect(checkedPorch(porch)).toEqual(porch)
  })
})

describe('checkedPorch outline refusals', () => {
  it.each([
    [
      'two edges',
      porchThrough([
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
      ]),
      /three edges/,
    ],
    [
      'a corner at NaN',
      porchThrough([{ x: NaN, y: 0 }, ...rectangle(6000, 2400).slice(1)]),
      /corner/,
    ],
    [
      'two edges with one id',
      samplePorch({
        steps: [],
        outline: samplePorch().outline.map((edge, index) =>
          index < 2 ? { ...edge, id: 'same' } : edge,
        ),
      }),
      /edge id/,
    ],
    [
      'an edge of 0.5 mm',
      porchThrough([
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 0.5 },
      ]),
      /1 mm/,
    ],
    [
      'a non-convex loop',
      porchThrough([
        { x: 0, y: 0 },
        { x: 6000, y: 0 },
        { x: 6000, y: 2400 },
        { x: 3000, y: 2400 },
        { x: 3000, y: 4800 },
        { x: 0, y: 4800 },
      ]),
      /convex/,
    ],
    ['a loop that goes around twice', porchThrough(starCorners()), /convex/],
    [
      'no open edge',
      samplePorch({
        outline: samplePorch().outline.map((edge) => ({ ...edge, kind: 'attached' as const })),
        steps: [],
      }),
      /at least one open edge/,
    ],
    ['a corner beyond the extent on a porch with no roof', beyondExtentWithoutRoof(), /extent/i],
    ['an outline too thin to give its roof a face', porchWithRoofTooThinForAFace(), /no face/],
  ])('refuses %s', (_name, porch, rule) => {
    expect(() => checkedPorch(porch)).toThrow(rule)
  })
})

describe('checkedPorch parameter refusals', () => {
  it.each([
    ['a deck drop of -1', samplePorch({ deckDrop: -1 }), /deck drop/i],
    ['a deck drop of Infinity', samplePorch({ deckDrop: Infinity }), /deck drop/i],
    ['a column width of 0', withSupports({ columnWidth: 0 }), /column width/i],
    ['a maximum spacing of 0', withSupports({ maximumSpacing: 0 }), /maximum spacing/i],
    ['a pier height of -1', withSupports({ pierHeight: -1 }), /pier height/i],
    ['a pier width of 0', withSupports({ pierWidth: 0 }), /pier width must be above 0/i],
    ['a railing height of 0', samplePorch({ railing: { height: 0 } }), /railing height/i],
    ['a plate height of 0 with a roof', samplePorch({ plateHeight: 0 }), /plate height/i],
    ['a plate height of NaN with a roof', samplePorch({ plateHeight: NaN }), /plate height/i],
    [
      'a plate height of 0 with no roof',
      withoutRoof(samplePorch({ plateHeight: 0 })),
      /plate height/i,
    ],
    [
      'a plate height of NaN with no roof',
      withoutRoof(samplePorch({ plateHeight: NaN })),
      /plate height/i,
    ],
    ['a roof pitch of 0', samplePorch({ roof: { pitch: 0, overhang: 300 } }), /pitch/i],
    ['a roof pitch of 5.01', samplePorch({ roof: { pitch: 5.01, overhang: 300 } }), /pitch/i],
    [
      'a roof overhang of 2001',
      samplePorch({ roof: { pitch: 0.25, overhang: 2001 } }),
      /overhang/i,
    ],
    ['a gable on every open edge, leaving no eave', everyOpenEdgeGable(), /eave/],
    [
      'a porch too shallow for its piers to leave a column line',
      porchThrough(rectangle(6000, 400)),
      /column line/i,
    ],
  ])('refuses %s', (_name, porch, rule) => {
    expect(() => checkedPorch(porch)).toThrow(rule)
  })
})

describe('checkedPorch steps and id refusals', () => {
  it.each([
    ['a flight on the attached edge', withSteps({ edgeId: 'north' }), /attached/i],
    [
      'a flight on an edge that is not in the outline',
      withSteps({ edgeId: 'nowhere' }),
      /not in the outline/,
    ],
    ['a flight of width 0', withSteps({ width: 0 }), /width of steps/i],
    ['a flight with a tread depth of 0', withSteps({ treadDepth: 0 }), /tread depth/i],
    [
      'a flight that starts before its edge',
      withSteps({ position: 500, width: 1200 }),
      /lie within edge/i,
    ],
    [
      'two flights that overlap on one edge',
      withSteps({ position: 3000, width: 1200 }, { position: 3500, width: 1200 }),
      /overlap/i,
    ],
    [
      'two flights with one id',
      samplePorch({
        steps: [
          { ...sampleFlight(), position: 1000 },
          { ...sampleFlight(), position: 5000 },
        ],
      }),
      /Steps ids must be unique within a porch/,
    ],
    [
      'a porch id with a colon',
      withoutRoof(samplePorch({ id: 'porch:1' })),
      /Porch, edge, and steps ids/,
    ],
    [
      'an edge id with a colon',
      withoutRoof(withFirstEdgeId(samplePorch({ steps: [] }), 'south:side')),
      /Porch, edge, and steps ids/,
    ],
    ['a steps id with a colon', withSteps({ id: 'steps:1' }), /Porch, edge, and steps ids/],
  ])('refuses %s', (_name, porch, rule) => {
    expect(() => checkedPorch(porch)).toThrow(rule)
  })
})

describe('checkedPorch flights meeting within the length tolerance', () => {
  const FIRST_END_MM = 3600
  const WIDTH_MM = 1200
  const secondPosition = (overlap: number): number => FIRST_END_MM - overlap + WIDTH_MM / 2

  it('accepts two flights on one edge that overlap by less than the length tolerance', () => {
    const porch = withSteps(
      { position: 3000, width: WIDTH_MM },
      { position: secondPosition(LENGTH_TOLERANCE_MM / 2), width: WIDTH_MM },
    )

    expect(() => checkedPorch(porch)).not.toThrow()
  })

  it('refuses two flights on one edge that overlap by more than the length tolerance', () => {
    const porch = withSteps(
      { position: 3000, width: WIDTH_MM },
      { position: secondPosition(LENGTH_TOLERANCE_MM * 2), width: WIDTH_MM },
    )

    expect(() => checkedPorch(porch)).toThrow(/overlap/i)
  })
})

describe('acceptedPorch', () => {
  it('gives the porch that checkedPorch gives', () => {
    const clockwise = clockwiseForm(samplePorch())

    expect(acceptedPorch(clockwise)).toEqual(checkedPorch(clockwise))
  })

  it('gives undefined for a porch that checkedPorch refuses', () => {
    expect(acceptedPorch(samplePorch({ deckDrop: -1 }))).toBeUndefined()
  })
})
