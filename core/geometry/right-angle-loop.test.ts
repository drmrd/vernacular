import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { hasInsideCorner, rightAngleLoopFault } from './right-angle-loop'

const HALF_TURN_DEGREES = 180
const TURN_DEGREES = 30

function corners(...pairs: [number, number][]): Point[] {
  return pairs.map(([x, y]) => ({ x, y }))
}

function turned(loop: readonly Point[], degrees: number): Point[] {
  const radians = (degrees * Math.PI) / HALF_TURN_DEGREES
  return loop.map(({ x, y }) => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  }))
}

const RECTANGLE = corners([0, 0], [6000, 0], [6000, 2000], [0, 2000])
const L_SHAPE = corners([0, 0], [6000, 0], [6000, 2000], [2000, 2000], [2000, 5000], [0, 5000])
const U_SHAPE = corners(
  [0, 0],
  [6000, 0],
  [6000, 5000],
  [4000, 5000],
  [4000, 2000],
  [2000, 2000],
  [2000, 5000],
  [0, 5000],
)
const T_SHAPE = corners(
  [0, 0],
  [6000, 0],
  [6000, 2000],
  [4000, 2000],
  [4000, 5000],
  [2000, 5000],
  [2000, 2000],
  [0, 2000],
)
const FIGURE_OF_EIGHT = corners(
  [0, 0],
  [4000, 0],
  [4000, 3000],
  [2000, 3000],
  [2000, -2000],
  [0, -2000],
)
const TOUCHING_ITSELF = corners(
  [0, 0],
  [2000, 0],
  [2000, 2000],
  [4000, 2000],
  [4000, 4000],
  [2000, 4000],
  [2000, 2000],
  [0, 2000],
)
const L_WITH_OBLIQUE_EDGE = corners(
  [0, 0],
  [6000, 0],
  [6000, 2000],
  [2000, 2000],
  [1500, 5000],
  [0, 5000],
)
const L_WITH_CORNER_ON_NEIGHBOR_LINE = corners(
  [0, 0],
  [3000, 0],
  [6000, 0],
  [6000, 2000],
  [2000, 2000],
  [2000, 5000],
  [0, 5000],
)

const RIGHT_ANGLED_WITH_INSIDE_CORNERS: [string, Point[]][] = [
  ['an L', L_SHAPE],
  ['a U', U_SHAPE],
  ['a T', T_SHAPE],
  ['an L turned 30 degrees', turned(L_SHAPE, TURN_DEGREES)],
  ['an L stored clockwise', [...L_SHAPE].reverse()],
]

describe('hasInsideCorner', () => {
  it.each([
    ['a rectangle', RECTANGLE],
    ['a rectangle stored clockwise', [...RECTANGLE].reverse()],
    ['a rectangle turned 30 degrees', turned(RECTANGLE, TURN_DEGREES)],
  ])('is false for %s', (_name, loop) => {
    expect(hasInsideCorner(loop)).toBe(false)
  })

  it.each(RIGHT_ANGLED_WITH_INSIDE_CORNERS)('is true for %s', (_name, loop) => {
    expect(hasInsideCorner(loop)).toBe(true)
  })
})

describe('rightAngleLoopFault', () => {
  it('finds no fault in a rectangle', () => {
    expect(rightAngleLoopFault(RECTANGLE)).toBeUndefined()
  })

  it.each(RIGHT_ANGLED_WITH_INSIDE_CORNERS)('finds no fault in %s', (_name, loop) => {
    expect(rightAngleLoopFault(loop)).toBeUndefined()
  })

  it.each([
    ['a figure of eight', FIGURE_OF_EIGHT],
    ['a loop that touches itself at a corner', TOUCHING_ITSELF],
  ])('says %s crosses itself', (_name, loop) => {
    expect(rightAngleLoopFault(loop)).toBe('crosses-itself')
  })

  it.each([
    ['an L with one oblique edge', L_WITH_OBLIQUE_EDGE],
    ['an L with a corner on the line between its neighbors', L_WITH_CORNER_ON_NEIGHBOR_LINE],
  ])('says %s is not square', (_name, loop) => {
    expect(rightAngleLoopFault(loop)).toBe('not-square')
  })
})
