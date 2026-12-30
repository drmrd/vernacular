import { describe, expect, it } from 'vitest'

import { planToWorld } from '../../core'
import { readPositions } from '../testing'

import {
  buildCutWindowWall,
  LOW_HEAD,
  SILL,
  VOID_LEFT,
  VOID_RIGHT,
} from './wall-opening-top-cut-test-support'
import { at, INNER, OUTER, REACH } from './wall-top-cut-test-support'
import { HALF_THICKNESS, HEIGHT, WALL_LENGTH } from './wall-test-support'

/**
 * Each corner of the uncut wall by its column (the ends a and b, the sides of the window j and k),
 * its side (+ interior, - exterior), and its level (floor, sill, head, top).
 */
const SIDES = [
  ['+', INNER],
  ['-', OUTER],
] as const
const LEVELS = [
  ['0', 0],
  ['s', SILL],
  ['h', LOW_HEAD],
  ['t', HEIGHT],
] as const
const CORNER_NAMES = new Map<string, string>()
for (const [column, x] of Object.entries({ a: 0, j: VOID_LEFT, k: VOID_RIGHT, b: WALL_LENGTH })) {
  for (const [side, y] of SIDES) {
    for (const [level, height] of LEVELS) {
      const world = planToWorld({ x, y }, height)
      CORNER_NAMES.set(`${world.x} ${world.y} ${world.z}`, `${column}${side}${level}`)
    }
  }
}

/** The triangles of the window wall as they are drawn without a cut, in their group order. */
const UNCUT_WINDOW_WALL = [
  'j+h j+s a+0 a+0 j+s k+s j+h a+0 a+t b+0 a+0 k+s j+h a+t b+t b+0 k+s k+h k+h j+h b+t b+t b+0 k+h',
  'a-0 j-s j-h k-s j-s a-0 a-t a-0 j-h k-s a-0 b-0 b-t a-t j-h k-h k-s b-0 b-t j-h k-h k-h b-0 b-t',
  'b+t a+t a-t b+t a-t b-t',
  'a+0 b+0 b-0 a+0 b-0 a-0',
  'a+t a+0 a-0 a+t a-0 a-t',
  'b+0 b+t b-t b+0 b-t b-0',
  'j+s j+h j-h j+s j-h j-s j+h k+h k-h j+h k-h j-h',
  'k+h k+s k-s k+h k-s k-h k+s j+s j-s k+s j-s k-s',
]

describe('a wall with a window that no cut reaches', () => {
  const plain = { sill: SILL, head: LOW_HEAD }

  it('draws a wall without a cut vertex for vertex as before', () => {
    const vertices = readPositions(buildCutWindowWall(plain).geometry).map(
      ({ x, y, z }) => CORNER_NAMES.get(`${x} ${y} ${z}`) ?? `${x} ${y} ${z}`,
    )

    expect(vertices.join(' ')).toBe(UNCUT_WINDOW_WALL.join(' '))
  })

  it('draws the same vertices when the cut lies only past the end of its footprint', () => {
    const past = WALL_LENGTH + HALF_THICKNESS
    const roof = 2000
    const topCut = [
      [
        at(past, OUTER, roof),
        at(WALL_LENGTH + REACH, OUTER, roof),
        at(WALL_LENGTH + REACH, INNER, roof),
        at(past, INNER, roof),
      ],
    ]

    const cut = buildCutWindowWall({ ...plain, topCut })

    const uncut = buildCutWindowWall(plain)
    expect(readPositions(cut.geometry)).toEqual(readPositions(uncut.geometry))
  })
})
