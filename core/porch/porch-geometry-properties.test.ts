import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type {
  Porch,
  PorchEdge,
  PorchRoof,
  PorchSteps,
  PorchSupports,
  PorchWallTie,
} from '../model/porch'
import type { Point } from '../model/types'
import { derivePorchGeometry, type PorchGeometry } from './porch-geometry'
import { acceptedPorch } from './porch-rules'
import { SAMPLE_PORCH_CONTEXT } from './porch-samples-test-support'

const RUNS = 200
const SEED = 20261211
const DECIMAL_PLACES = -Math.log10(LENGTH_TOLERANCE_MM)
const MILLIS = 1000
const PERCENT = 100

interface PorchParts {
  length: number
  depth: number
  slants: readonly [left: number, right: number]
  deckDrop: number
  plateHeight: number
  wallTie: PorchWallTie | undefined
  supports: PorchSupports | undefined
  railingHeight: number | undefined
  roof: PorchRoof | undefined
  flightWidth: number
  flightFraction: number
  secondGap: number | undefined
  withFlight: boolean
}

const integer = (min: number, max: number) => fc.integer({ min, max })
const maybe = <T>(arbitrary: fc.Arbitrary<T>) => fc.option(arbitrary, { nil: undefined })

const supportsArbitrary = fc.record({
  shape: fc.constantFrom('round' as const, 'square' as const),
  columnWidth: integer(100, 300),
  maximumSpacing: integer(1500, 3500),
  pierHeight: integer(0, 600),
  pierWidth: integer(300, 500),
})

const roofArbitrary = fc.record({
  pitch: integer(10, 60).map((percent) => percent / PERCENT),
  overhang: integer(200, 600),
})

const partsArbitrary: fc.Arbitrary<PorchParts> = fc.record({
  length: integer(4000, 9000),
  depth: integer(2000, 3500),
  slants: fc.oneof(
    fc.constant<readonly [number, number]>([0, 0]),
    fc.tuple(integer(0, 800), integer(0, 800)),
  ),
  deckDrop: integer(0, 900),
  plateHeight: integer(2400, 3200),
  wallTie: fc.constantFrom<PorchWallTie | undefined>(undefined, 'column', 'ledger'),
  supports: maybe(supportsArbitrary),
  railingHeight: maybe(integer(800, 1100)),
  roof: maybe(roofArbitrary),
  flightWidth: integer(900, 1500),
  flightFraction: integer(0, MILLIS),
  secondGap: maybe(integer(0, 700)),
  withFlight: fc.boolean(),
})

/** A rectangle or a trapezoid, the house on the north edge, with up to two flights on the south edge. */
function porchOf(parts: PorchParts): Porch {
  const { length, depth, slants } = parts
  const outline: PorchEdge[] = [
    { id: 'south', start: { x: 0, y: 0 }, kind: 'open' },
    { id: 'east', start: { x: length, y: 0 }, kind: 'open' },
    { id: 'north', start: { x: length - slants[1], y: depth }, kind: 'attached' },
    { id: 'west', start: { x: slants[0], y: depth }, kind: 'open' },
  ]
  const half = parts.flightWidth / 2
  const first = half + Math.round((parts.flightFraction / MILLIS) * (length - parts.flightWidth))
  const flight = (id: string, position: number) => ({
    id,
    edgeId: 'south',
    position,
    width: parts.flightWidth,
    treadDepth: 280,
  })
  const steps = parts.withFlight ? [flight('first', first)] : []
  if (parts.withFlight && parts.secondGap !== undefined) {
    steps.push(flight('second', first + parts.flightWidth + parts.secondGap))
  }
  const porch: Porch = { id: 'porch-random', outline, deckDrop: parts.deckDrop, steps }
  porch.plateHeight = parts.plateHeight
  if (parts.wallTie !== undefined) porch.wallTie = parts.wallTie
  if (parts.supports !== undefined) porch.supports = parts.supports
  if (parts.railingHeight !== undefined) porch.railing = { height: parts.railingHeight }
  if (parts.roof !== undefined) porch.roof = parts.roof
  return porch
}

const porchArbitrary = partsArbitrary
  .map(porchOf)
  .filter((porch) => acceptedPorch(porch) !== undefined)
const supportedPorchArbitrary = porchArbitrary.filter((porch) => porch.supports !== undefined)

function derived(porch: Porch): PorchGeometry {
  return derivePorchGeometry(porch, SAMPLE_PORCH_CONTEXT)
}

function shiftedBy(value: unknown, dx: number, dy: number): unknown {
  if (Array.isArray(value)) return value.map((item) => shiftedBy(item, dx, dy))
  if (typeof value !== 'object' || value === null) return value
  const copy = Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, shiftedBy(item, dx, dy)]),
  ) as Record<string, unknown>
  if (typeof copy.x === 'number' && typeof copy.y === 'number') {
    copy.x += dx
    copy.y += dy
  }
  return copy
}

function expectClose(actual: unknown, expected: unknown, path: string): void {
  if (typeof expected === 'number') {
    expect(actual, path).toBeCloseTo(expected, DECIMAL_PLACES)
  } else if (Array.isArray(expected)) {
    expect(Array.isArray(actual) ? actual.length : -1, path).toBe(expected.length)
    expected.forEach((item, index) => expectClose((actual as unknown[])[index], item, path))
  } else if (typeof expected === 'object' && expected !== null) {
    const defined = Object.entries(expected).filter(([, item]) => item !== undefined)
    expect(Object.keys(actual as object).sort(), path).toEqual(defined.map(([key]) => key).sort())
    for (const [key, item] of defined) {
      expectClose((actual as Record<string, unknown>)[key], item, `${path}.${key}`)
    }
  } else {
    expect(actual, path).toEqual(expected)
  }
}

interface EdgeFrame {
  edge: PorchEdge
  start: Point
  unit: Point
  inward: Point
  length: number
}

function frameOf(outline: PorchEdge[], index: number): EdgeFrame {
  const edge = outline[index] as PorchEdge
  const end = (outline[(index + 1) % outline.length] as PorchEdge).start
  const length = Math.hypot(end.x - edge.start.x, end.y - edge.start.y)
  const unit = { x: (end.x - edge.start.x) / length, y: (end.y - edge.start.y) / length }
  return { edge, start: edge.start, unit, inward: { x: -unit.y, y: unit.x }, length }
}

const along = (frame: EdgeFrame, point: Point) =>
  (point.x - frame.start.x) * frame.unit.x + (point.y - frame.start.y) * frame.unit.y

const inwardOf = (frame: EdgeFrame, point: Point) =>
  (point.x - frame.start.x) * frame.inward.x + (point.y - frame.start.y) * frame.inward.y

const movedInward = (frame: EdgeFrame, by: number): EdgeFrame => ({
  ...frame,
  start: { x: frame.start.x + frame.inward.x * by, y: frame.start.y + frame.inward.y * by },
})

/** Where the column line of `frame` meets the line of `other`, along `frame`. */
function meetingAlong(frame: EdgeFrame, other: EdgeFrame, inset: number): number {
  const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x
  const onLine = {
    x: frame.start.x + frame.inward.x * inset - other.start.x,
    y: frame.start.y + frame.inward.y * inset - other.start.y,
  }
  return -cross(other.unit, onLine) / cross(other.unit, frame.unit)
}

function columnLine(geometry: PorchGeometry, frame: EdgeFrame, inset: number): number[] {
  return geometry.columns
    .filter((column) => Math.abs(inwardOf(frame, column.position) - inset) <= LENGTH_TOLERANCE_MM)
    .map((column) => along(frame, column.position))
}

const columnsAlong = (geometry: PorchGeometry, frame: EdgeFrame, inset: number) =>
  columnLine(geometry, frame, inset).filter(
    (t) => t >= -LENGTH_TOLERANCE_MM && t <= frame.length + LENGTH_TOLERANCE_MM,
  )

/** The ends of the column line of an edge, split into wall ends (no column) and free ends (a column). */
function edgeEnds(porch: Porch, index: number, inset: number) {
  const { outline } = porch
  const ends = { wallEnds: [] as number[], freeEnds: [] as number[] }
  for (const step of [outline.length - 1, 1]) {
    const neighbor = frameOf(outline, (index + step) % outline.length)
    const isWall = porch.wallTie === 'ledger' && neighbor.edge.kind === 'attached'
    const line = isWall ? neighbor : movedInward(neighbor, inset)
    ends[isWall ? 'wallEnds' : 'freeEnds'].push(meetingAlong(frameOf(outline, index), line, inset))
  }
  return ends
}

function flightRunsThrough(flights: PorchSteps[], from: number, to: number): boolean {
  return flights.some((flight) => {
    const reach = Math.min(to, flight.position + flight.width / 2)
    return reach - Math.max(from, flight.position - flight.width / 2) > LENGTH_TOLERANCE_MM
  })
}

describe('derivePorchGeometry over random porches', () => {
  const options = { numRuns: RUNS, seed: SEED }

  it('moves every derived point by the translation and changes no height', () => {
    const translated = fc.record({
      porch: porchArbitrary,
      dx: integer(-3000, 3000),
      dy: integer(-3000, 3000),
    })

    fc.assert(
      fc.property(translated, ({ porch, dx, dy }) => {
        const moved = {
          ...porch,
          outline: porch.outline.map((edge) => ({
            ...edge,
            start: { x: edge.start.x + dx, y: edge.start.y + dy },
          })),
        }

        expectClose(derived(moved), shiftedBy(derived(porch), dx, dy), 'geometry')
      }),
      options,
    )
  })

  it('puts a column at each end of every open edge that is not a wall end', () => {
    fc.assert(
      fc.property(supportedPorchArbitrary, (porch) => {
        const geometry = derived(porch)
        const inset = (porch.supports?.pierWidth ?? 0) / 2
        porch.outline.forEach((edge, index) => {
          if (edge.kind !== 'open') return
          const columns = columnLine(geometry, frameOf(porch.outline, index), inset)
          for (const end of edgeEnds(porch, index, inset).freeEnds) {
            const nearest = Math.min(...columns.map((t) => Math.abs(t - end)))

            expect(nearest, `${edge.id} end at ${end}`).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
          }
        })
      }),
      options,
    )
  })

  it('keeps every gap that no flight runs through within the maximum spacing', () => {
    fc.assert(
      fc.property(supportedPorchArbitrary, (porch) => {
        const geometry = derived(porch)
        const { pierWidth = 0, maximumSpacing = 0 } = porch.supports ?? {}
        porch.outline.forEach((edge, index) => {
          if (edge.kind !== 'open') return
          const frame = frameOf(porch.outline, index)
          const stations = [
            ...columnsAlong(geometry, frame, pierWidth / 2),
            ...edgeEnds(porch, index, pierWidth / 2).wallEnds,
          ].sort((a, b) => a - b)
          const flights = porch.steps.filter((flight) => flight.edgeId === edge.id)
          stations.slice(1).forEach((station, gapIndex) => {
            const from = stations[gapIndex] as number
            if (flightRunsThrough(flights, from, station)) return

            expect(station - from).toBeLessThanOrEqual(maximumSpacing + LENGTH_TOLERANCE_MM)
          })
        })
      }),
      options,
    )
  })

  it('keeps every column inside the deck outline and off the wall line', () => {
    fc.assert(
      fc.property(supportedPorchArbitrary, (porch) => {
        const geometry = derived(porch)
        const inset = (porch.supports?.pierWidth ?? 0) / 2
        const frames = porch.outline.map((_edge, index) => frameOf(porch.outline, index))
        for (const { position } of geometry.columns) {
          for (const frame of frames) {
            expect(inwardOf(frame, position)).toBeGreaterThanOrEqual(-LENGTH_TOLERANCE_MM)
            if (frame.edge.kind === 'attached') {
              expect(inwardOf(frame, position)).toBeGreaterThanOrEqual(inset - LENGTH_TOLERANCE_MM)
            }
          }
        }
      }),
      options,
    )
  })
})
