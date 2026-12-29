import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { edgesAround } from './piece-edges'

type Corner = [x: number, y: number]

/** A rectangle with its corners counterclockwise, as the pieces of a ceiling have them. */
const rectangle = ([west, south]: Corner, [east, north]: Corner): Point[] => [
  { x: west, y: south },
  { x: east, y: south },
  { x: east, y: north },
  { x: west, y: north },
]

const STEP_MM = 50

/** Edges cut into short steps, so that neither their order nor where they are split counts. */
function stepsOf(edges: readonly { from: Point; to: Point }[]): string[] {
  return edges
    .flatMap(({ from, to }) => {
      const count = Math.round(Math.hypot(to.x - from.x, to.y - from.y) / STEP_MM)
      const at = (step: number): string => {
        const x = from.x + ((to.x - from.x) * step) / count
        const y = from.y + ((to.y - from.y) * step) / count
        return `${Math.round(x)},${Math.round(y)}`
      }
      return Array.from({ length: count }, (_, step) => [at(step), at(step + 1)].sort().join(' '))
    })
    .sort()
}

/** The steps of one closed line through the corners. */
function closedLine(...corners: Corner[]): string[] {
  const places = corners.map(([x, y]) => ({ x, y }))
  return stepsOf(places.map((from, index) => ({ from, to: places[(index + 1) % places.length]! })))
}

describe('edgesAround', () => {
  it.each([
    {
      pieces: 'that lie side by side',
      shapes: [rectangle([0, 0], [1000, 1000]), rectangle([1000, 0], [2000, 500])],
      around: closedLine([0, 0], [2000, 0], [2000, 500], [1000, 500], [1000, 1000], [0, 1000]),
    },
    {
      pieces: 'of a strip and a half room from one corner',
      shapes: [rectangle([0, 0], [4000, 450]), rectangle([0, 0], [2000, 3000])],
      around: closedLine([0, 0], [4000, 0], [4000, 450], [2000, 450], [2000, 3000], [0, 3000]),
    },
    {
      pieces: 'that are equal, once',
      shapes: [rectangle([0, 0], [1000, 1000]), rectangle([0, 0], [1000, 1000])],
      around: closedLine([0, 0], [1000, 0], [1000, 1000], [0, 1000]),
    },
    {
      pieces: 'of two strips that are deeper than half of the room',
      shapes: [rectangle([0, 0], [4000, 600]), rectangle([0, 400], [4000, 1000])],
      around: closedLine([0, 0], [4000, 0], [4000, 1000], [0, 1000]),
    },
    {
      pieces: 'of which one is inside the other',
      shapes: [rectangle([0, 0], [2000, 2000]), rectangle([500, 500], [1000, 1000])],
      around: closedLine([0, 0], [2000, 0], [2000, 2000], [0, 2000]),
    },
  ])('gives the line around pieces $pieces', ({ shapes, around }) => {
    expect(stepsOf(edgesAround(shapes))).toEqual(around)
  })
})
