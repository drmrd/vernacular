import { describe, expect, it } from 'vitest'
import { SUPPORTED_EXTENT_MM } from '../geometry/tolerance'
import type { Roof, RoofEdge } from '../model/roof'
import type { Point } from '../model/types'
import {
  checkedRoof,
  MAXIMUM_ROOF_OVERHANG_MM,
  MAXIMUM_ROOF_PITCH,
  MINIMUM_ROOF_EDGE_LENGTH_MM,
} from './roof-rules'
import { acuteRoofWhoseFootprintEndsShortOfExtent } from './roof-extent-test-support'
import {
  GABLE_KINDS,
  HIP_KINDS,
  SHED_KINDS,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from './roof-samples-test-support'

function roofThrough(corners: readonly Point[], overrides: Partial<Roof> = {}): Roof {
  const outline: RoofEdge[] = corners.map((start, index) => ({
    id: `edge-${index}`,
    start,
    kind: 'eave',
  }))
  return sampleRoof({}, { outline, ...overrides })
}

const COLON_RULE = /Roof and edge ids must not contain a colon/

/** The roof with its first edge renamed. */
function withFirstEdgeId(roof: Roof, id: string): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge, index) => (index === 0 ? { ...edge, id } : edge)),
  }
}

function roofWithoutEaves(): Roof {
  return sampleRoof({ south: 'gable', north: 'gable', east: 'gable', west: 'gable' })
}

function starCorners(): Point[] {
  const corners = Array.from({ length: 5 }, (_, index) => {
    const angle = (2 * Math.PI * index) / 5
    return { x: 5000 * Math.cos(angle), y: 5000 * Math.sin(angle) }
  })
  return [0, 2, 4, 1, 3].map((index) => corners[index] ?? { x: 0, y: 0 })
}

function rotatedAboutOrigin(corners: readonly Point[], degrees: number): Point[] {
  const angle = (degrees * Math.PI) / 180
  return corners.map(({ x, y }) => ({
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  }))
}

function translatedEast(corners: readonly Point[], dx: number): Point[] {
  return corners.map(({ x, y }) => ({ x: x + dx, y }))
}

function rectangleWithMiddleNorthCorner(northMiddleY: number): Point[] {
  return [
    { x: 0, y: 0 },
    { x: 10000, y: 0 },
    { x: 10000, y: 6000 },
    { x: 5000, y: northMiddleY },
    { x: 0, y: 6000 },
  ]
}

describe('checkedRoof', () => {
  it.each([
    ['hip', HIP_KINDS],
    ['gable', GABLE_KINDS],
    ['shed', SHED_KINDS],
  ])('returns the %s sample roof equal to its input', (_form, kinds) => {
    const roof = sampleRoof(kinds)

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('winds a clockwise outline counterclockwise, keeping each edge id, kind, and span', () => {
    const clockwise = sampleRoof(
      {},
      {
        outline: [
          { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'west', start: { x: 0, y: 6000 }, kind: 'gable' },
          { id: 'north', start: { x: 10000, y: 6000 }, kind: 'eave' },
          { id: 'east', start: { x: 10000, y: 0 }, kind: 'gable' },
        ],
      },
    )

    expect(checkedRoof(clockwise).outline).toEqual([
      { id: 'east', start: { x: 0, y: 0 }, kind: 'gable' },
      { id: 'north', start: { x: 10000, y: 0 }, kind: 'eave' },
      { id: 'west', start: { x: 10000, y: 6000 }, kind: 'gable' },
      { id: 'south', start: { x: 0, y: 6000 }, kind: 'eave' },
    ])
  })
})

describe('checkedRoof refusals', () => {
  it.each([
    [
      'two edges',
      roofThrough([
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
      ]),
      /three edges/,
    ],
    [
      'an edge 0.5 mm long',
      roofThrough([
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
        { x: 10000, y: 0.5 },
      ]),
      /1 mm/,
    ],
    [
      'an L-shaped outline',
      roofThrough([
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
        { x: 10000, y: 3000 },
        { x: 5000, y: 3000 },
        { x: 5000, y: 6000 },
        { x: 0, y: 6000 },
      ]),
      /convex/,
    ],
    [
      'a fifth corner in the middle of one side',
      roofThrough([
        { x: 0, y: 0 },
        { x: 10000, y: 0 },
        { x: 10000, y: 6000 },
        { x: 5000, y: 6000 },
        { x: 0, y: 6000 },
      ]),
      /convex/,
    ],
    [
      'a corner 0.0005 mm off the line of its neighbors',
      roofThrough(rectangleWithMiddleNorthCorner(6000.0005)),
      /convex/,
    ],
    [
      'a corner on the line of its neighbors in a rotated outline',
      roofThrough(rotatedAboutOrigin(rectangleWithMiddleNorthCorner(6000), 30)),
      /convex/,
    ],
    ['a star whose corners all turn left', roofThrough(starCorners()), /convex/],
    ['no eave edge', roofWithoutEaves(), /eave/],
    ['a pitch of 0', sampleRoof({}, { pitch: 0 }), /pitch/],
    ['a pitch above the maximum', sampleRoof({}, { pitch: 5.01 }), /pitch/],
    ['a pitch of NaN', sampleRoof({}, { pitch: NaN }), /pitch/],
    ['an overhang of -1', sampleRoof({}, { overhang: -1 }), /^The overhang/],
    ['an overhang above the maximum', sampleRoof({}, { overhang: 2001 }), /^The overhang/],
    ['an overhang of Infinity', sampleRoof({}, { overhang: Infinity }), /^The overhang/],
    ['a rake overhang of -1', sampleRoof({}, { rakeOverhang: -1 }), /rake overhang/],
    ['a rake overhang above the maximum', sampleRoof({}, { rakeOverhang: 2001 }), /rake overhang/],
    ['a rake overhang of Infinity', sampleRoof({}, { rakeOverhang: Infinity }), /rake overhang/],
    ['a plate height of 0', sampleRoof({}, { plateHeight: 0 }), /plate height/],
    [
      'a corner with x of NaN',
      roofThrough([
        { x: NaN, y: 0 },
        { x: 10000, y: 0 },
        { x: 10000, y: 6000 },
        { x: 0, y: 6000 },
      ]),
      /corner/,
    ],
    [
      'two edges with one id',
      sampleRoof(
        {},
        {
          outline: [
            { id: 'same', start: { x: 0, y: 0 }, kind: 'eave' },
            { id: 'same', start: { x: 10000, y: 0 }, kind: 'eave' },
            { id: 'north', start: { x: 10000, y: 6000 }, kind: 'eave' },
            { id: 'west', start: { x: 0, y: 6000 }, kind: 'eave' },
          ],
        },
      ),
      /edge id/,
    ],
    ['a roof id with a colon', sampleRoof({}, { id: 'roof:1' }), COLON_RULE],
    ['an edge id with a colon', withFirstEdgeId(sampleRoof(), 'east:side'), COLON_RULE],
  ])('refuses %s', (_name, roof, rule) => {
    expect(() => checkedRoof(roof)).toThrow(rule)
  })
})

describe('checkedRoof faces', () => {
  it('refuses a triangle too thin to give a roof face, saying the roof has no face', () => {
    const roof = sampleRoof(
      {},
      {
        outline: [
          { id: 'a', start: { x: 0, y: 0 }, kind: 'gable' },
          { id: 'b', start: { x: 1000, y: 0 }, kind: 'eave' },
          { id: 'c', start: { x: 500, y: 0.1 }, kind: 'eave' },
        ],
        overhang: 0,
        rakeOverhang: 0,
      },
    )

    expect(() => checkedRoof(roof)).toThrow(/no face/)
  })
})

describe('checkedRoof acceptance', () => {
  it.each([
    ['the maximum pitch', { pitch: MAXIMUM_ROOF_PITCH }],
    ['an overhang of 0', { overhang: 0 }],
    ['the maximum overhang', { overhang: MAXIMUM_ROOF_OVERHANG_MM }],
    ['a rake overhang of 0', { rakeOverhang: 0 }],
    ['the maximum rake overhang', { rakeOverhang: MAXIMUM_ROOF_OVERHANG_MM }],
  ])('accepts %s', (_name, overrides) => {
    const roof = sampleRoof({}, overrides)

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('accepts a roof with no plate height', () => {
    const roof = sampleRoofWithoutPlateHeight()

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('accepts a triangle with one eave', () => {
    const roof = sampleRoof(
      {},
      {
        outline: [
          { id: 'south', start: { x: 0, y: 0 }, kind: 'eave' },
          { id: 'east', start: { x: 10000, y: 0 }, kind: 'gable' },
          { id: 'west', start: { x: 5000, y: 6000 }, kind: 'gable' },
        ],
      },
    )

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('accepts a corner 0.002 mm beyond the straight-line tolerance', () => {
    const roof = roofThrough(rectangleWithMiddleNorthCorner(6000 + 0.002))

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('accepts an edge exactly the minimum length', () => {
    const roof = roofThrough([
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: MINIMUM_ROOF_EDGE_LENGTH_MM },
      { x: 0, y: MINIMUM_ROOF_EDGE_LENGTH_MM },
    ])

    expect(checkedRoof(roof)).toEqual(roof)
  })
})

const SLIVER_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 1 },
]

describe('checkedRoof supported extent', () => {
  it('refuses a roof whose footprint crosses the extent while its outline stays inside', () => {
    const roof = acuteRoofWhoseFootprintEndsShortOfExtent(-100)

    expect(() => checkedRoof(roof)).toThrow(/extent/i)
  })

  it('refuses the clockwise form of a roof whose footprint crosses the extent', () => {
    const roof = acuteRoofWhoseFootprintEndsShortOfExtent(-100)
    const clockwise = {
      ...roof,
      outline: roof.outline.map((edge, index, edges) => ({
        ...edge,
        start: edges[edges.length - 1 - index]?.start ?? edge.start,
      })),
    }

    expect(() => checkedRoof(clockwise)).toThrow(/extent/i)
  })

  it('accepts a roof whose footprint ends just inside the extent', () => {
    const roof = acuteRoofWhoseFootprintEndsShortOfExtent(100)

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('refuses a sliver at the origin whose eave corner runs past the extent', () => {
    const roof = roofThrough(SLIVER_CORNERS)

    expect(() => checkedRoof(roof)).toThrow(/extent/i)
  })

  it('accepts the same sliver when it has no overhang', () => {
    const roof = roofThrough(SLIVER_CORNERS, { overhang: 0, rakeOverhang: 0 })

    expect(checkedRoof(roof)).toEqual(roof)
  })

  it('accepts a near-straight corner between an eave and a gable with different overhangs', () => {
    const roof = roofThrough(rectangleWithMiddleNorthCorner(6000 + 0.003), {
      overhang: 400,
      rakeOverhang: 300,
    })
    // edge-3 runs from the near-straight north corner (5000, 6000.003) to (0, 6000).
    const outline = roof.outline.map((edge) =>
      edge.id === 'edge-3' ? { ...edge, kind: 'gable' as const } : edge,
    )
    const withGable = { ...roof, outline }

    expect(checkedRoof(withGable)).toEqual(withGable)
  })

  it('refuses a roof wholly beyond the extent', () => {
    const box = [
      { x: 0, y: 0 },
      { x: 10000, y: 0 },
      { x: 10000, y: 6000 },
      { x: 0, y: 6000 },
    ]
    const roof = roofThrough(translatedEast(box, 3 * SUPPORTED_EXTENT_MM))

    expect(() => checkedRoof(roof)).toThrow(/extent/i)
  })
})
