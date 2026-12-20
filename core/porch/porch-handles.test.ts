import { describe, expect, it } from 'vitest'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { porchHandles, porchResized, type PorchHandle } from './porch-handles'
import { EVERY_STORED_FORM, samplePorch } from './porch-samples-test-support'

const LENGTH_MM = 6000
const DEPTH_MM = 2400
const TURN_DEGREES = 30
const HALF_TURN_DEGREES = 180
const PRECISION = 6

/** The sample porch's sides: south, east, north (against the house), and west, running counterclockwise. */
const SOUTH = { kind: 'edge', edgeId: 'south' } as const
const SOUTH_CORNER = { kind: 'corner', edgeId: 'south' } as const
const EAST_CORNER = { kind: 'corner', edgeId: 'east' } as const

function turned(point: Point, degrees = TURN_DEGREES): Point {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  return {
    x: point.x * Math.cos(radians) - point.y * Math.sin(radians),
    y: point.x * Math.sin(radians) + point.y * Math.cos(radians),
  }
}

function turnedPorch(porch: Porch, degrees = TURN_DEGREES): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({ ...edge, start: turned(edge.start, degrees) })),
  }
}

function withStarts(porch: Porch, starts: readonly Point[]): Porch {
  return {
    ...porch,
    outline: porch.outline.map((edge, index) => ({ ...edge, start: starts[index]! })),
  }
}

function startsOf(outline: readonly PorchEdge[]): Point[] {
  return outline.map((edge) => edge.start)
}

function expectStarts(outline: readonly PorchEdge[] | undefined, expected: readonly Point[]): void {
  expect(outline).toBeDefined()
  const starts = startsOf(outline!)
  expect(starts).toHaveLength(expected.length)
  starts.forEach((start, index) => {
    expect(start.x).toBeCloseTo(expected[index]!.x, PRECISION)
    expect(start.y).toBeCloseTo(expected[index]!.y, PRECISION)
  })
}

function handleOf(handles: readonly PorchHandle[], kind: string, edgeId: string): PorchHandle {
  const found = handles.find((handle) => handle.kind === kind && handle.edgeId === edgeId)
  if (found === undefined) throw new Error(`No ${kind} handle for the ${edgeId} edge`)
  return found
}

function expectHandleAt(handle: PorchHandle, point: Point): void {
  expect(handle.point.x).toBeCloseTo(point.x, PRECISION)
  expect(handle.point.y).toBeCloseTo(point.y, PRECISION)
}

describe('porchHandles of a rectangle porch', () => {
  it('gives four corner handles at the starts of their edges and four edge handles at their middles', () => {
    const handles = porchHandles(samplePorch())

    expect(handles).toHaveLength(8)
    expectHandleAt(handleOf(handles, 'corner', 'south'), { x: 0, y: 0 })
    expectHandleAt(handleOf(handles, 'corner', 'east'), { x: LENGTH_MM, y: 0 })
    expectHandleAt(handleOf(handles, 'corner', 'north'), { x: LENGTH_MM, y: DEPTH_MM })
    expectHandleAt(handleOf(handles, 'corner', 'west'), { x: 0, y: DEPTH_MM })
    expectHandleAt(handleOf(handles, 'edge', 'south'), { x: LENGTH_MM / 2, y: 0 })
    expectHandleAt(handleOf(handles, 'edge', 'east'), { x: LENGTH_MM, y: DEPTH_MM / 2 })
    expectHandleAt(handleOf(handles, 'edge', 'north'), { x: LENGTH_MM / 2, y: DEPTH_MM })
    expectHandleAt(handleOf(handles, 'edge', 'west'), { x: 0, y: DEPTH_MM / 2 })
  })

  it.each(EVERY_STORED_FORM)(
    'puts each corner handle at the start of its stored edge and each edge handle at its middle (%s)',
    (_form, store) => {
      const stored = store(samplePorch())

      const handles = porchHandles(stored)

      expect(handles).toHaveLength(8)
      stored.outline.forEach((edge, index) => {
        const next = stored.outline[(index + 1) % stored.outline.length]!
        expectHandleAt(handleOf(handles, 'corner', edge.id), edge.start)
        expectHandleAt(handleOf(handles, 'edge', edge.id), {
          x: (edge.start.x + next.start.x) / 2,
          y: (edge.start.y + next.start.y) / 2,
        })
      })
    },
  )

  it('gives the handles of a porch turned 30 degrees where the turned rectangle has its corners', () => {
    const handles = porchHandles(turnedPorch(samplePorch()))

    expect(handles).toHaveLength(8)
    expectHandleAt(handleOf(handles, 'corner', 'east'), turned({ x: LENGTH_MM, y: 0 }))
    expectHandleAt(handleOf(handles, 'edge', 'north'), turned({ x: LENGTH_MM / 2, y: DEPTH_MM }))
  })
})

describe('porchHandles of an outline that is not a rectangle', () => {
  const trapezoid = withStarts(samplePorch(), [
    { x: 0, y: 0 },
    { x: LENGTH_MM, y: 0 },
    { x: 5000, y: DEPTH_MM },
    { x: 1000, y: DEPTH_MM },
  ])
  const parallelogram = withStarts(samplePorch(), [
    { x: 0, y: 0 },
    { x: LENGTH_MM, y: 0 },
    { x: LENGTH_MM + 800, y: DEPTH_MM },
    { x: 800, y: DEPTH_MM },
  ])
  const triangle: Porch = {
    ...samplePorch(),
    outline: samplePorch().outline.slice(0, 3),
    steps: [],
  }
  const pentagon: Porch = {
    ...samplePorch(),
    outline: [
      ...samplePorch().outline.slice(0, 3),
      { id: 'corner-cut', start: { x: 3000, y: 3200 }, kind: 'open' },
      samplePorch().outline[3]!,
    ],
    steps: [],
  }

  it.each([
    ['a trapezoid', trapezoid],
    ['a parallelogram', parallelogram],
    ['a triangle', triangle],
    ['a pentagon', pentagon],
  ])('gives no handle for %s', (_shape, porch) => {
    expect(porchHandles(porch)).toEqual([])
  })
})

describe('porchResized by an edge handle', () => {
  it('moves the edge opposite the house 600 mm outward, giving a rectangle 3000 deep with the same ids', () => {
    const resized = porchResized(samplePorch(), SOUTH, { x: LENGTH_MM / 2, y: -600 })

    expectStarts(resized, [
      { x: 0, y: -600 },
      { x: LENGTH_MM, y: -600 },
      { x: LENGTH_MM, y: DEPTH_MM },
      { x: 0, y: DEPTH_MM },
    ])
    expect(resized!.map((edge) => edge.id)).toEqual(['south', 'east', 'north', 'west'])
  })

  it('moves the edge along its normal only, so the point may be anywhere along the edge', () => {
    const resized = porchResized(samplePorch(), SOUTH, { x: 5200, y: -600 })

    expectStarts(resized, [
      { x: 0, y: -600 },
      { x: LENGTH_MM, y: -600 },
      { x: LENGTH_MM, y: DEPTH_MM },
      { x: 0, y: DEPTH_MM },
    ])
  })

  it('can also make the porch shallower, and move a side edge', () => {
    expectStarts(porchResized(samplePorch(), SOUTH, { x: 100, y: 600 }), [
      { x: 0, y: 600 },
      { x: LENGTH_MM, y: 600 },
      { x: LENGTH_MM, y: DEPTH_MM },
      { x: 0, y: DEPTH_MM },
    ])
    expectStarts(
      porchResized(samplePorch(), { kind: 'edge', edgeId: 'east' }, { x: 6500, y: 300 }),
      [
        { x: 0, y: 0 },
        { x: 6500, y: 0 },
        { x: 6500, y: DEPTH_MM },
        { x: 0, y: DEPTH_MM },
      ],
    )
  })

  it('moves the edge of a porch turned 30 degrees along its own normal', () => {
    const resized = porchResized(turnedPorch(samplePorch()), SOUTH, turned({ x: 2000, y: -600 }))

    expectStarts(resized, [
      turned({ x: 0, y: -600 }),
      turned({ x: LENGTH_MM, y: -600 }),
      turned({ x: LENGTH_MM, y: DEPTH_MM }),
      turned({ x: 0, y: DEPTH_MM }),
    ])
  })
})

describe('porchResized by a corner handle', () => {
  it('moves the corner and the two edges that meet there, leaving the other two where they are', () => {
    const resized = porchResized(samplePorch(), SOUTH_CORNER, { x: -500, y: -300 })

    expectStarts(resized, [
      { x: -500, y: -300 },
      { x: LENGTH_MM, y: -300 },
      { x: LENGTH_MM, y: DEPTH_MM },
      { x: -500, y: DEPTH_MM },
    ])
  })

  it('moves a corner at the start of a side edge the same way', () => {
    const resized = porchResized(samplePorch(), EAST_CORNER, { x: 6500, y: -300 })

    expectStarts(resized, [
      { x: 0, y: -300 },
      { x: 6500, y: -300 },
      { x: 6500, y: DEPTH_MM },
      { x: 0, y: DEPTH_MM },
    ])
  })

  it('keeps four right angles on a porch turned 30 degrees', () => {
    const resized = porchResized(
      turnedPorch(samplePorch()),
      SOUTH_CORNER,
      turned({ x: -500, y: -300 }),
    )

    expectStarts(resized, [
      turned({ x: -500, y: -300 }),
      turned({ x: LENGTH_MM, y: -300 }),
      turned({ x: LENGTH_MM, y: DEPTH_MM }),
      turned({ x: -500, y: DEPTH_MM }),
    ])
  })
})

describe('porchResized when the porch would flip or collapse', () => {
  const ACROSS_THE_HOUSE_SIDE_MM = DEPTH_MM

  it.each([
    ['onto the opposite edge', ACROSS_THE_HOUSE_SIDE_MM],
    ['past the opposite edge', DEPTH_MM + 600],
    ['to within half a millimeter of the opposite edge', DEPTH_MM - 0.5],
    ['to a millimeter from the opposite edge', DEPTH_MM - 1],
  ])('gives no outline for an edge handle moved %s', (_where, y) => {
    expect(porchResized(samplePorch(), SOUTH, { x: LENGTH_MM / 2, y })).toBeUndefined()
  })

  it('keeps an outline whose moved side is 2 mm', () => {
    const resized = porchResized(samplePorch(), SOUTH, { x: LENGTH_MM / 2, y: DEPTH_MM - 2 })

    expect(resized).toBeDefined()
    expect(resized![0]!.start.y).toBeCloseTo(DEPTH_MM - 2, PRECISION)
  })

  it.each([
    ['past the opposite corner along x', { x: LENGTH_MM + 400, y: -300 }],
    ['past the opposite corner along y', { x: 500, y: DEPTH_MM + 400 }],
    ['to the opposite corner', { x: LENGTH_MM, y: DEPTH_MM }],
  ])('gives no outline for a corner handle moved %s', (_where, point) => {
    expect(porchResized(samplePorch(), SOUTH_CORNER, point)).toBeUndefined()
  })

  it('gives no outline for a porch turned 30 degrees whose edge handle moves past the opposite edge', () => {
    expect(
      porchResized(turnedPorch(samplePorch()), SOUTH, turned({ x: 0, y: DEPTH_MM + 100 })),
    ).toBeUndefined()
  })
})

describe('porchResized and the parts of the porch other than its corners', () => {
  it('gives every edge back with its id and kind, the attached side still attached', () => {
    const porch = samplePorch()

    const resized = porchResized(porch, SOUTH_CORNER, { x: -500, y: -300 })

    const withoutStart = (edge: PorchEdge) => ({ ...edge, start: undefined })
    expect(resized!.map(withoutStart)).toEqual(porch.outline.map(withoutStart))
    expect(resized!.map((edge) => edge.kind)).toEqual(['open', 'open', 'attached', 'open'])
  })

  it('leaves the porch it was given as it was', () => {
    const porch = samplePorch()
    const before = structuredClone(porch)

    porchResized(porch, SOUTH, { x: 3000, y: -600 })

    expect(porch).toEqual(before)
  })
})
