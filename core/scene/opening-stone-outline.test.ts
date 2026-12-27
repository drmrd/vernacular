import { describe, expect, it } from 'vitest'
import { openingStoneOutline } from '../index'
import type { OpeningStone, Point } from '../index'
import { WINDOW } from './opening-stone-boxes-test-support'

const TURNED = { ...WINDOW, along: { x: 0, y: 1 }, normal: { x: -1, y: 0 } }

function sill(across: OpeningStone['across']): OpeningStone {
  return { part: 'sill', along: { min: -550, max: 550 }, up: { min: 765, max: 900 }, across }
}

const RIGHT_SILL = sill({ min: -90, max: -50 })
const LEFT_SILL = sill({ min: 50, max: 90 })

function closePoints(points: readonly (readonly [number, number])[]): Point[] {
  return points.map(([x, y]) => ({
    x: expect.closeTo(x) as number,
    y: expect.closeTo(y) as number,
  }))
}

describe('openingStoneOutline', () => {
  it.each([
    {
      face: 'on the right side of the wall',
      node: WINDOW,
      stone: RIGHT_SILL,
      outline: closePoints([
        [2450, -50],
        [2450, -90],
        [3550, -90],
        [3550, -50],
      ]),
    },
    {
      face: 'on the left side of the wall',
      node: WINDOW,
      stone: LEFT_SILL,
      outline: closePoints([
        [2450, 50],
        [2450, 90],
        [3550, 90],
        [3550, 50],
      ]),
    },
    {
      face: 'of a turned wall',
      node: TURNED,
      stone: RIGHT_SILL,
      outline: closePoints([
        [3050, -550],
        [3090, -550],
        [3090, 550],
        [3050, 550],
      ]),
    },
  ])(
    'goes out from the face $face, along the stone, and back to the face',
    ({ node, stone, outline }) => {
      expect(openingStoneOutline(node, stone)).toEqual(outline)
    },
  )
})
