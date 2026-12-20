import { expect } from 'vitest'
import type { PorchEdge } from '../model/porch'
import type { RoofEdgeKind } from '../model/roof'
import type { Point } from '../model/types'

const HALF_TURN_DEGREES = 180
const TURN_DEGREES = 30
const LENGTH = 6000
const DEPTH = 2400
const ARM_REACH = -3000
const WEST_ARM_START = 500
const WEST_ARM_END = 1500
const EAST_ARM_START = 4500
const EAST_ARM_END = 5500

export function points(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

/** An edge starting at the point; one that states `abutting` is attached, the others are open. */
export function edge(id: string, [x, y]: [number, number], roofEdge?: RoofEdgeKind): PorchEdge {
  return {
    id,
    start: { x, y },
    kind: roofEdge === 'abutting' ? 'attached' : 'open',
    ...(roofEdge !== undefined && { roofEdge }),
  }
}

/**
 * A rectangle 6000 by 2400 with the house on its north side, counterclockwise from the south-west
 * corner. Every edge states its roof edge kind, so a copy of it shows.
 */
export const RECTANGLE: PorchEdge[] = [
  edge('south', [0, 0], 'gable'),
  edge('east', [LENGTH, 0], 'gable'),
  edge('north', [LENGTH, DEPTH], 'abutting'),
  edge('west', [0, DEPTH], 'gable'),
]
export const RECTANGLE_CORNERS = RECTANGLE.map((each) => each.start)

export function turned(corners: readonly Point[], degrees = TURN_DEGREES): Point[] {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  return corners.map(({ x, y }) => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  }))
}

export function withStarts(edges: readonly PorchEdge[], starts: readonly Point[]): PorchEdge[] {
  return edges.map((each, index) => ({ ...each, start: starts[index] as Point }))
}

/** An arm 1000 wide and 3000 long on the south edge, 500 from its west end. */
export const BAY_NEAR_WEST_END = points(
  [0, 0],
  [WEST_ARM_START, 0],
  [WEST_ARM_START, ARM_REACH],
  [WEST_ARM_END, ARM_REACH],
  [WEST_ARM_END, 0],
  [LENGTH, 0],
  [LENGTH, DEPTH],
  [0, DEPTH],
)
/** The same arm 500 from the east end, so the part of the south edge after it is the short one. */
export const BAY_NEAR_EAST_END = points(
  [0, 0],
  [EAST_ARM_START, 0],
  [EAST_ARM_START, ARM_REACH],
  [EAST_ARM_END, ARM_REACH],
  [EAST_ARM_END, 0],
  [LENGTH, 0],
  [LENGTH, DEPTH],
  [0, DEPTH],
)

/** An edge that keeps the id, kind, and roof edge kind of the old edge with this id. */
export function kept(id: string): { kept: string } {
  return { kept: id }
}

/** An edge with an id of its own: open, and with the roof edge kind that it copies, if any. */
export function fresh(roofEdge?: RoofEdgeKind): { fresh: RoofEdgeKind | 'none' } {
  return { fresh: roofEdge ?? 'none' }
}

type Slot = ReturnType<typeof kept> | ReturnType<typeof fresh>

export interface CarriedOver {
  readonly previous: readonly PorchEdge[]
  readonly corners: readonly Point[]
  /** What each edge of the result is, in order. */
  readonly slots: readonly Slot[]
  /** The ids of the fresh edges, in any order. */
  readonly freshIds: readonly string[]
}

/**
 * Asserts the edges start at the corners, one for each, that each slot has its kind of edge, that
 * the ids of the fresh edges are exactly the expected ones, and that no id repeats or has a colon.
 */
export function expectCarried(result: readonly PorchEdge[], expected: CarriedOver): void {
  const { previous, corners, slots, freshIds } = expected
  expect(result.map((each) => each.start)).toEqual(corners)
  expect(result).toHaveLength(slots.length)
  slots.forEach((slot, index) => {
    const actual = result[index] as PorchEdge
    if ('kept' in slot) {
      const old = previous.find((each) => each.id === slot.kept) as PorchEdge
      expect(actual, `edge ${index}`).toEqual({ ...old, start: corners[index] })
      return
    }
    expect(actual.kind, `edge ${index}`).toBe('open')
    if (slot.fresh === 'none') expect(actual).not.toHaveProperty('roofEdge')
    else expect(actual.roofEdge, `edge ${index}`).toBe(slot.fresh)
  })
  const freshOnes = result.filter((_each, index) => 'fresh' in (slots[index] as Slot))
  expect(freshOnes.map((each) => each.id).sort()).toEqual([...freshIds].sort())
  const ids = result.map((each) => each.id)
  expect(new Set(ids).size).toBe(ids.length)
  ids.forEach((id) => expect(id).not.toContain(':'))
}
