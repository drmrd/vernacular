import { describe, expect, it } from 'vitest'
import type { PlanBounds } from '../geometry/plan-bounds'
import { linePath, pathEnd, pathStart } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { effectiveWallThickness } from './construction-profile'
import type { WallSceneNode } from './scene-graph'
import { around, sceneNode } from './scene-node-test-support'
import { distancePastWallEnd, distanceToWallBody, WALL_HIT_PRIORITY, wallHit } from './wall-hit'

const TOLERANCE = 50
// Wider than half the thickness of these walls, so that it reaches past their faces.
const WIDE_TOLERANCE = 150
const GRID_STEP_MM = 25
const GRID_MARGIN_MM = 400

function wall(start: Point, end: Point, extra: Partial<WallSceneNode> = {}): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: 'wall:w',
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: 200,
    ...extra,
  })
}

// Runs from (1000, 1000) along the 3-4-5 direction (0.6, 0.8) for 5000 mm.
const slanted = wall({ x: 1000, y: 1000 }, { x: 4000, y: 5000 })
const reversed = wall({ x: 4000, y: 5000 }, { x: 1000, y: 1000 })
const level = wall({ x: 0, y: 0 }, { x: 4000, y: 0 })
// So thick that its face lines lie more than 150 mm from the centerline.
const thick = wall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { thickness: 600 })
const diagonal = wall({ x: 0, y: 0 }, { x: 4000, y: 4000 })
const speck = wall({ x: 500, y: 500 }, { x: 500, y: 500 })
// A body narrower than twice the tolerance, so that a band stays beside it.
const thin = wall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { thickness: 60 })
const masonry = wall(
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { thickness: 114, constructionProfile: 'solid-masonry-stone' },
)

// The point at right angles to the slanted wall, 1000 mm along it, `offset` to its positive side.
function besideSlanted(offset: number): Point {
  return { x: 1600 - 0.8 * offset, y: 1800 + 0.6 * offset }
}

describe('wallHit', () => {
  it('bounds a wall with the box around its two ends, whichever way it was drawn', () => {
    const box = { min: { x: 1000, y: 1000 }, max: { x: 4000, y: 5000 } }

    expect(wallHit.bounds(slanted)).toEqual(box)
    expect(wallHit.bounds(reversed)).toEqual(box)
  })

  it('bounds a wall of no length with its single point', () => {
    expect(wallHit.bounds(speck)).toEqual({ min: { x: 500, y: 500 }, max: { x: 500, y: 500 } })
  })

  it('hits at distance 0 on the centerline', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(0), TOLERANCE)).toBeCloseTo(0, 6)
    expect(wallHit.hitTest(level, { x: 2000, y: 0 }, TOLERANCE)).toBe(0)
  })

  it('hits at distance 0 anywhere between the faces, at right angles to a slanted wall', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(40), TOLERANCE)).toBe(0)
    expect(wallHit.hitTest(reversed, besideSlanted(-99), TOLERANCE)).toBe(0)
    expect(wallHit.hitTest(level, { x: 2000, y: TOLERANCE }, TOLERANCE)).toBe(0)
  })

  it('hits outside the body at the distance to the face, at right angles to it', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(120), WIDE_TOLERANCE)).toBeCloseTo(20, 6)
    expect(wallHit.hitTest(reversed, besideSlanted(-120), WIDE_TOLERANCE)).toBeCloseTo(20, 6)
  })

  it('hits a point whose distance to the centerline is exactly the tolerance', () => {
    const at = { x: 2000, y: WIDE_TOLERANCE }

    expect(wallHit.hitTest(level, at, WIDE_TOLERANCE)).toBe(50)
  })

  it('hits at distance 0 on a face line, farther than the tolerance from the centerline', () => {
    expect(wallHit.hitTest(thick, { x: 2000, y: 300 }, 150)).toBe(0)
    expect(wallHit.hitTest(thick, { x: 2000, y: -300 }, 150)).toBe(0)
  })

  it('misses past the face of a wall thicker than twice the tolerance', () => {
    expect(wallHit.hitTest(slanted, besideSlanted(110), TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(level, { x: 2000, y: 101 }, TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(level, { x: 2000, y: -101 }, TOLERANCE)).toBeNull()
  })

  it('hits beside a thin body at its distance to the body, within reach of the centerline', () => {
    expect(wallHit.hitTest(thin, { x: 2000, y: 40 }, TOLERANCE)).toBeCloseTo(10, 6)
    expect(wallHit.hitTest(thin, { x: 2000, y: -TOLERANCE }, TOLERANCE)).toBeCloseTo(20, 6)
    expect(wallHit.hitTest(thin, { x: 2000, y: TOLERANCE + 1 }, TOLERANCE)).toBeNull()
  })

  it('reaches half a thickness past either end at the corners of the body', () => {
    expect(wallHit.hitTest(level, { x: 4090, y: 90 }, TOLERANCE)).toBeCloseTo(90, 6)
    expect(wallHit.hitTest(level, { x: -90, y: -90 }, TOLERANCE)).toBeCloseTo(90, 6)
  })

  it('measures from the path end beyond the body, not from the line it lies on', () => {
    expect(wallHit.hitTest(level, { x: 4130, y: 0 }, WIDE_TOLERANCE)).toBeCloseTo(130, 6)
    expect(wallHit.hitTest(level, { x: -130, y: 0 }, WIDE_TOLERANCE)).toBeCloseTo(130, 6)
  })

  it('reaches half a thickness past either end, at the distance past that end', () => {
    expect(wallHit.hitTest(level, { x: 4100, y: 0 }, TOLERANCE)).toBeCloseTo(100, 6)
    expect(wallHit.hitTest(level, { x: -100, y: 0 }, TOLERANCE)).toBeCloseTo(100, 6)
    // Off the centerline, the distance is to the flat end of the body, not to the centerline end.
    expect(wallHit.hitTest(level, { x: 4080, y: 90 }, TOLERANCE)).toBeCloseTo(80, 6)
    expect(wallHit.hitTest(level, { x: 4110, y: 0 }, TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(slanted, { x: 400, y: 200 }, TOLERANCE)).toBeNull()
  })

  it('measures past the end of a thin wall from its body, without what the end adds', () => {
    expect(wallHit.hitTest(thin, { x: 4040, y: 0 }, TOLERANCE)).toBeCloseTo(40, 6)
    expect(wallHit.hitTest(thin, { x: -40, y: 0 }, TOLERANCE)).toBeCloseTo(40, 6)
    expect(wallHit.hitTest(thin, { x: 4051, y: 0 }, TOLERANCE)).toBeNull()
    expect(wallHit.hitTest(thin, { x: 4040, y: 35 }, TOLERANCE)).toBeNull()
  })

  it('hits a wall of no length near its single point and not far from it', () => {
    expect(wallHit.hitTest(speck, { x: 520, y: 500 }, TOLERANCE)).toBeCloseTo(20, 6)
    expect(wallHit.hitTest(speck, { x: 900, y: 500 }, TOLERANCE)).toBeNull()
  })

  it('gives a wall of no length no body as thick as the wall', () => {
    expect(wallHit.hitTest(speck, { x: 500, y: 500 }, TOLERANCE)).toBe(0)
    expect(wallHit.hitTest(speck, { x: 590, y: 500 }, TOLERANCE)).toBeNull()
  })

  it('selects a wall of no length with a rectangle around its point only', () => {
    expect(wallHit.crossesRect(speck, around({ x: 500, y: 500 }, 10))).toBe(true)
    expect(wallHit.crossesRect(speck, around({ x: 540, y: 500 }, 10))).toBe(false)
  })

  it('crosses a rectangle over the outer band of the body alone', () => {
    const band = { min: { x: 1000, y: 60 }, max: { x: 1200, y: 90 } }

    expect(wallHit.crossesRect(level, band)).toBe(true)
  })

  it('does not cross a rectangle beside a free end', () => {
    expect(wallHit.crossesRect(level, around({ x: 4050, y: 0 }, 30))).toBe(false)
  })

  it('crosses a rectangle that the centerline passes through', () => {
    expect(wallHit.crossesRect(slanted, around(besideSlanted(0), 40))).toBe(true)
  })

  it('crosses a rectangle that the centerline only touches', () => {
    const resting = { min: { x: 1000, y: -100 }, max: { x: 1500, y: 0 } }

    expect(wallHit.crossesRect(level, resting)).toBe(true)
  })

  it('does not cross a rectangle that overlaps only the bounding box of a diagonal wall', () => {
    const cornerOfBox = { min: { x: 3000, y: 500 }, max: { x: 3500, y: 1000 } }

    expect(wallHit.crossesRect(diagonal, cornerOfBox)).toBe(false)
  })

  it('does not cross a rectangle beside the wall', () => {
    expect(wallHit.crossesRect(level, around({ x: 2000, y: 500 }, 100))).toBe(false)
  })

  it('has the wall hit priority', () => {
    expect(wallHit.hitPriority).toBe(WALL_HIT_PRIORITY)
  })
})

describe('distanceToWallBody', () => {
  it('is 0 between the faces, however small the tolerance', () => {
    expect(distanceToWallBody(level, { x: 2000, y: 99 }, 1)).toBe(0)
  })

  it('is 0 exactly on a face', () => {
    expect(distanceToWallBody(level, { x: 2000, y: 100 }, 1)).toBe(0)
  })

  it('is 0 in the body, the distance to it within the tolerance, and else null', () => {
    expect(distanceToWallBody(level, { x: 2000, y: 90 }, TOLERANCE)).toBe(0)
    expect(distanceToWallBody(thin, { x: 2000, y: 40 }, TOLERANCE)).toBeCloseTo(10, 6)
    expect(distanceToWallBody(level, { x: 2000, y: 101 }, TOLERANCE)).toBeNull()
  })

  it('takes the body as thick as the construction profile of the wall', () => {
    const half = effectiveWallThickness(masonry) / 2

    expect(distanceToWallBody(masonry, { x: 2000, y: half - 1 }, TOLERANCE)).toBe(0)
    expect(distanceToWallBody(masonry, { x: 2000, y: half + 1 }, TOLERANCE)).toBeNull()
  })

  it('measures a wall of no length from its point', () => {
    expect(distanceToWallBody(speck, { x: 500, y: 500 }, TOLERANCE)).toBe(0)
    expect(distanceToWallBody(speck, { x: 520, y: 500 }, TOLERANCE)).toBeCloseTo(20, 6)
    expect(distanceToWallBody(speck, { x: 590, y: 500 }, TOLERANCE)).toBeNull()
  })
})

describe('distancePastWallEnd', () => {
  it('is negative within the ends, by the distance to the nearer end', () => {
    expect(distancePastWallEnd(level, { x: 1000, y: 0 })).toBe(-1000)
    expect(distancePastWallEnd(level, { x: 3000, y: 0 })).toBe(-1000)
    expect(distancePastWallEnd(level, { x: 2000, y: 90 })).toBe(-2000)
    expect(distancePastWallEnd(slanted, besideSlanted(90))).toBeCloseTo(-1000, 6)
  })

  it('is the distance past either end beyond it', () => {
    expect(distancePastWallEnd(level, { x: 4100, y: 0 })).toBe(100)
    expect(distancePastWallEnd(level, { x: -100, y: 0 })).toBe(100)
    expect(distancePastWallEnd(slanted, { x: 4060, y: 5080 })).toBeCloseTo(100, 6)
  })

  it('is 0 for a wall of no length', () => {
    expect(distancePastWallEnd(speck, { x: 520, y: 500 })).toBe(0)
  })
})

const contains = ({ min, max }: PlanBounds, { x, y }: Point): boolean =>
  x >= min.x && x <= max.x && y >= min.y && y <= max.y

const steps = (from: number, to: number): number[] =>
  Array.from(
    { length: Math.floor((to - from + 2 * GRID_MARGIN_MM) / GRID_STEP_MM) + 1 },
    (_, index) => from - GRID_MARGIN_MM + index * GRID_STEP_MM,
  )

/** The points of a grid around the wall that a click at no tolerance hits. */
function hitPointsOf(node: WallSceneNode): Point[] {
  const { min, max } = wallHit.bounds(node)
  return steps(min.x, max.x)
    .flatMap((x) => steps(min.y, max.y).map((y) => ({ x, y })))
    .filter((point) => wallHit.hitTest(node, point, 0) !== null)
}

describe('the hit bounds of a wall', () => {
  it.each([
    ['a level wall', level],
    ['a slanted wall', slanted],
    ['a wall with a construction profile', masonry],
  ])('hold every point that %s is hit at, beyond its bounds', (_name, node) => {
    const points = hitPointsOf(node)
    const box = wallHit.hitBounds?.(node) ?? wallHit.bounds(node)

    expect(points.some((point) => !contains(wallHit.bounds(node), point))).toBe(true)
    expect(points.filter((point) => !contains(box, point))).toEqual([])
  })

  it('hold its whole body, past both faces and both ends', () => {
    const box = wallHit.hitBounds?.(level)

    expect(box?.min.x).toBeLessThanOrEqual(-100)
    expect(box?.min.y).toBeLessThanOrEqual(-100)
    expect(box?.max.x).toBeGreaterThanOrEqual(4100)
    expect(box?.max.y).toBeGreaterThanOrEqual(100)
  })

  it('leave the bounds of the wall as they are, around its two ends', () => {
    expect(wallHit.bounds(masonry)).toEqual({
      min: pathStart(masonry.path),
      max: pathEnd(masonry.path),
    })
  })
})
