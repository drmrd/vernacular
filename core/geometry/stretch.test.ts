import { describe, expect, it } from 'vitest'
import { liesAlong, type Stretch } from './stretch'

const SIDE: Stretch = { start: { x: 0, y: 0 }, end: { x: 1000, y: 0 } }

function stretch(fromX: number, toX: number, y = 0): Stretch {
  return { start: { x: fromX, y }, end: { x: toX, y } }
}

describe('liesAlong', () => {
  it.each<[string, Stretch, boolean]>([
    ['on the line of the side that shares a length of it', stretch(500, 1500), true],
    ['on the line of the side that only meets its end', stretch(1000, 2000), false],
    ['on a parallel line', stretch(0, 1000, 500), false],
  ])('judges a stretch %s', (_case, other, expected) => {
    expect(liesAlong(SIDE, other)).toBe(expected)
  })
})
