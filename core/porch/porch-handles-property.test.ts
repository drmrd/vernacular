import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { porchResized } from './porch-handles'
import { EVERY_STORED_FORM, samplePorch } from './porch-samples-test-support'

const RUNS = 300
const SEED = 20261219
const PRECISION = 5
const SHARED_EPSILON = 1e-6
const HALF_TURN_DEGREES = 180
const HUNDREDTHS = 100
const WHOLE_TURN_HUNDREDTHS = 36000
const SIDE_MIN_MM = 100
const SIDE_MAX_MM = 20000
const CLEAR_OF_THE_FAR_SIDE_MM = 20
const OFFSET_MM = 5000
const CORNERS = 4

const integer = (min: number, max: number) => fc.integer({ min, max })

interface Move {
  readonly width: number
  readonly depth: number
  readonly turn: number
  readonly origin: Point
  readonly storedForm: number
  readonly kind: 'corner' | 'edge'
  readonly index: number
  /** How far past the opposite side the handle lands along x and y, in the rectangle's own axes. */
  readonly beyondX: number
  readonly beyondY: number
  /** Where along the moved edge the point lands; the move ignores it. */
  readonly slide: number
}

const moveArbitrary: fc.Arbitrary<Move> = fc.record({
  width: integer(SIDE_MIN_MM, SIDE_MAX_MM),
  depth: integer(SIDE_MIN_MM, SIDE_MAX_MM),
  turn: integer(0, WHOLE_TURN_HUNDREDTHS - 1).map((hundredths) => hundredths / HUNDREDTHS),
  origin: fc.record({ x: integer(-OFFSET_MM, OFFSET_MM), y: integer(-OFFSET_MM, OFFSET_MM) }),
  storedForm: integer(0, EVERY_STORED_FORM.length - 1),
  kind: fc.constantFrom('corner' as const, 'edge' as const),
  index: integer(0, CORNERS - 1),
  beyondX: integer(CLEAR_OF_THE_FAR_SIDE_MM, SIDE_MAX_MM),
  beyondY: integer(CLEAR_OF_THE_FAR_SIDE_MM, SIDE_MAX_MM),
  slide: integer(-SIDE_MAX_MM, SIDE_MAX_MM),
})

/** Plan points to the rectangle's own axes and back: a turn about the origin, then an offset. */
function frameOf(move: Move) {
  const radians = (move.turn * Math.PI) / HALF_TURN_DEGREES
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return {
    place: ({ x, y }: Point): Point => ({
      x: x * cos - y * sin + move.origin.x,
      y: x * sin + y * cos + move.origin.y,
    }),
    unplace: (point: Point): Point => {
      const x = point.x - move.origin.x
      const y = point.y - move.origin.y
      return { x: x * cos + y * sin, y: -x * sin + y * cos }
    },
  }
}

/** The sample porch as a rectangle `width` by `depth`, turned and offset, stored in one of the eight forms. */
function storedPorch(move: Move, place: (point: Point) => Point): Porch {
  const corners: Point[] = [
    { x: 0, y: 0 },
    { x: move.width, y: 0 },
    { x: move.width, y: move.depth },
    { x: 0, y: move.depth },
  ]
  const base = samplePorch({ steps: [] })
  const placed = {
    ...base,
    outline: base.outline.map((edge, index) => ({ ...edge, start: place(corners[index]!) })),
  }
  return EVERY_STORED_FORM[move.storedForm]![1](placed)
}

const sign = (value: number): number => (value < 0 ? -1 : 1)
const at = <T>(items: readonly T[], index: number): T => items[index % items.length]!

/** The point in the rectangle's axes that the handle is sent to, always clear of the fixed side. */
function localTarget(move: Move, local: readonly Point[]): Point {
  const here = at(local, move.index)
  const opposite = at(local, move.index + 2)
  const onSharedX = Math.abs(here.x - at(local, move.index + 1).x) < SHARED_EPSILON
  const beyond = (anchor: number, own: number, distance: number) =>
    anchor + sign(own - anchor) * distance
  if (move.kind === 'corner') {
    return {
      x: beyond(opposite.x, here.x, move.beyondX),
      y: beyond(opposite.y, here.y, move.beyondY),
    }
  }
  return onSharedX
    ? { x: beyond(opposite.x, here.x, move.beyondX), y: move.slide }
    : { x: move.slide, y: beyond(opposite.y, here.y, move.beyondY) }
}

function dotOfNeighbors(starts: readonly Point[], corner: number): number {
  const before = at(starts, corner + CORNERS - 1)
  const here = at(starts, corner)
  const after = at(starts, corner + 1)
  const a = { x: here.x - before.x, y: here.y - before.y }
  const b = { x: after.x - here.x, y: after.y - here.y }
  return (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y))
}

function expectSamePoint(actual: Point, expected: Point): void {
  expect(actual.x).toBeCloseTo(expected.x, PRECISION)
  expect(actual.y).toBeCloseTo(expected.y, PRECISION)
}

describe('porchResized over every size, turn, and stored form of a rectangle', () => {
  it('keeps four right angles, the opposite side where it was, the ids and kinds in order, and lands the handle on the point', () => {
    fc.assert(
      fc.property(moveArbitrary, (move) => {
        const { place, unplace } = frameOf(move)
        const porch = storedPorch(move, place)
        const starts = porch.outline.map((edge) => edge.start)
        const local = starts.map(unplace)
        const target = localTarget(move, local)

        const resized = porchResized(
          porch,
          { kind: move.kind, edgeId: porch.outline[move.index]!.id },
          place(target),
        )

        expect(resized).toBeDefined()
        const moved = resized!.map((edge) => edge.start)
        for (let corner = 0; corner < CORNERS; corner += 1) {
          expect(dotOfNeighbors(moved, corner)).toBeCloseTo(0, PRECISION)
        }
        const fixed = move.kind === 'corner' ? [2] : [2, 3]
        for (const offset of fixed) {
          expectSamePoint(at(moved, move.index + offset), at(starts, move.index + offset))
        }
        expect(resized!.map((edge) => edge.id)).toEqual(porch.outline.map((edge) => edge.id))
        expect(resized!.map((edge) => edge.kind)).toEqual(porch.outline.map((edge) => edge.kind))
        if (move.kind === 'corner') {
          expectSamePoint(at(moved, move.index), place(target))
        } else {
          const onSharedX =
            Math.abs(at(local, move.index).x - at(local, move.index + 1).x) < SHARED_EPSILON
          for (const end of [0, 1]) {
            const landed = unplace(at(moved, move.index + end))
            expect(onSharedX ? landed.x : landed.y).toBeCloseTo(
              onSharedX ? target.x : target.y,
              PRECISION,
            )
          }
        }
      }),
      { numRuns: RUNS, seed: SEED },
    )
  })
})
