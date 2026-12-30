import { describe, expect, it } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  elementKey,
  linePath,
  pathEnd,
  pathStart,
  type Point,
  type SceneGraph,
  type WallSceneNode,
} from '../../core'
import type { PlanBounds } from '../../core'
import { hitTestWalls } from './hit-test'
import { hitTestWallFace } from './hit-test-wall-face'
import { elementsCrossingRect, elementsInRect } from './marquee'
import { snapPoint, type SnapContext, type SnapKind } from './snap'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const TOLERANCE_MM = 50
const WITHIN_TOLERANCE_OFFSET_MM = 40
// Past the face of a wall 200 mm thick, and past the tolerance.
const BEYOND_BODY_OFFSET_MM = 110

function wall(id: string, start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: 200,
  })
}

// Runs from (1000, 1000) along the 3-4-5 direction (0.6, 0.8) for 5000 mm.
const slanted = wall('wall:slanted', { x: 1000, y: 1000 }, { x: 4000, y: 5000 })
const reversed = wall('wall:reversed', pathEnd(slanted.path), pathStart(slanted.path))
const point = wall('wall:point', { x: 500, y: 500 }, { x: 500, y: 500 })

// The point at right angles to the slanted wall, 1000 mm along it, `offsetMm` to its positive side.
function besideSlanted(offsetMm: number): Point {
  return { x: 1600 - 0.8 * offsetMm, y: 1800 + 0.6 * offsetMm }
}

function context(walls: WallSceneNode[], extras: Partial<SnapContext> = {}): SnapContext {
  return { walls, gridSpacingMm: 0, toleranceMm: TOLERANCE_MM, ...extras }
}

function scene(walls: WallSceneNode[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls,
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

describe('snapping to a slanted wall', () => {
  it('snaps to the point halfway along both axes', () => {
    expect(snapPoint({ x: 2504, y: 2997 }, context([slanted]))).toEqual({
      point: { x: 2500, y: 3000 },
      kind: 'midpoint',
      referenceId: slanted.id,
    })
  })

  it('snaps onto the wall at the foot of the perpendicular from the cursor', () => {
    // 1000 mm along the wall is (1600, 1800); the cursor is 10 mm off to one side.
    const result = snapPoint({ x: 1592, y: 1806 }, context([slanted]))

    expect(result?.kind).toBe('edge')
    expect(result?.point.x).toBeCloseTo(1600, 6)
    expect(result?.point.y).toBeCloseTo(1800, 6)
  })

  it('does not snap onto the wall line beyond either end', () => {
    expect(snapPoint({ x: 700, y: 600 }, context([slanted]))).toBeNull()
    expect(snapPoint({ x: 4300, y: 5400 }, context([slanted]))).toBeNull()
  })

  it('crosses two slanted wall lines past their ends', () => {
    const falling = wall('wall:falling', { x: 3000, y: 1000 }, { x: 2000, y: 2000 })
    const rising = wall('wall:rising', { x: 0, y: 0 }, { x: 500, y: 500 })

    const result = snapPoint({ x: 2004, y: 2003 }, context([rising, falling]))

    expect(result?.point).toEqual({ x: 2000, y: 2000 })
  })

  it.each<[SnapKind, Point, Point]>([
    ['parallel', { x: 592, y: 806 }, { x: 600, y: 800 }],
    ['perpendicular', { x: -794, y: 608 }, { x: -800, y: 600 }],
  ])('constrains a segment %s to the wall direction', (kind, cursor, expected) => {
    const result = snapPoint(
      cursor,
      context([slanted], { origin: { x: 0, y: 0 }, freeAngle: true }),
    )

    expect(result?.kind).toBe(kind)
    expect(result?.referenceId).toBe(slanted.id)
    expect(result?.point.x).toBeCloseTo(expected.x, 6)
    expect(result?.point.y).toBeCloseTo(expected.y, 6)
  })

  it('takes the angle lock reference from the wall nearest the cursor', () => {
    const far = wall('wall:far', { x: 9000, y: 0 }, { x: 9000, y: 1000 })
    const result = snapPoint(
      { x: 620, y: 790 },
      context([far, slanted], { toleranceMm: 1, origin: { x: 0, y: 0 } }),
    )

    expect(result?.kind).toBe('angle')
    expect(result?.referenceId).toBe(slanted.id)
  })
})

describe('snapping to a zero-length wall', () => {
  const cursor = { x: 510, y: 505 }
  const snapped = (disabled: SnapKind[]) =>
    snapPoint(cursor, context([point], { disabledKinds: new Set(disabled) }))

  it.each<[SnapKind, SnapKind[]]>([
    ['endpoint', []],
    ['midpoint', ['endpoint']],
    ['edge', ['endpoint', 'midpoint']],
  ])('offers its single point as an %s snap', (kind, disabled) => {
    expect(snapped(disabled)).toEqual({ point: pathStart(point.path), kind, referenceId: point.id })
  })

  it('forms no intersection with another wall', () => {
    const other = wall('wall:other', { x: 0, y: 510 }, { x: 100, y: 510 })

    expect(
      snapPoint(
        cursor,
        context([point, other], { disabledKinds: new Set(['endpoint', 'midpoint', 'edge']) }),
      ),
    ).toBeNull()
  })

  it('gives a segment no parallel or perpendicular direction', () => {
    const result = snapPoint(
      { x: 8, y: 2000 },
      context([point], { origin: { x: 0, y: 0 }, freeAngle: true }),
    )

    expect(result).toBeNull()
  })
})

describe('hit testing slanted and zero-length walls', () => {
  it('measures the distance to a slanted wall at right angles to it', () => {
    const within = besideSlanted(WITHIN_TOLERANCE_OFFSET_MM)
    const beyond = besideSlanted(BEYOND_BODY_OFFSET_MM)

    expect(hitTestWalls([slanted], within, TOLERANCE_MM)).toBe(slanted.id)
    expect(hitTestWalls([slanted], beyond, TOLERANCE_MM)).toBeNull()
  })

  it('does not hit the wall line far before the start', () => {
    expect(hitTestWalls([slanted], { x: 400, y: 200 }, TOLERANCE_MM)).toBeNull()
  })

  it('hits a zero-length wall near its single point and not far from it', () => {
    expect(hitTestWalls([point], { x: 520, y: 500 }, TOLERANCE_MM)).toBe(point.id)
    expect(hitTestWalls([point], { x: 900, y: 500 }, TOLERANCE_MM)).toBeNull()
  })
})

describe('face hit testing slanted and zero-length walls', () => {
  // 80 mm to either side of the point 1000 mm along the slanted wall.
  const positiveSide = { x: 1536, y: 1848 }
  const negativeSide = { x: 1664, y: 1752 }

  it.each([
    { target: slanted, wallId: 'slanted', cursor: positiveSide, side: 'left', alongMm: 1000 },
    { target: slanted, wallId: 'slanted', cursor: negativeSide, side: 'right', alongMm: 1000 },
    { target: reversed, wallId: 'reversed', cursor: positiveSide, side: 'right', alongMm: 4000 },
    { target: reversed, wallId: 'reversed', cursor: negativeSide, side: 'left', alongMm: 4000 },
  ])(
    'names the $side face of the $wallId wall relative to its direction',
    ({ target, wallId, cursor, side, alongMm }) => {
      const hit = hitTestWallFace([target], cursor, TOLERANCE_MM)

      expect(hit).toEqual({ wallId, side, alongMm: expect.closeTo(alongMm) })
    },
  )

  it('picks the nearest of several walls in range', () => {
    const near = wall('wall:near', { x: 0, y: 0 }, { x: 1000, y: 0 })
    const far = wall('wall:far', { x: 0, y: 220 }, { x: 1000, y: 220 })

    expect(hitTestWallFace([far, near], { x: 500, y: 100 }, 150)).toEqual({
      wallId: 'near',
      side: 'left',
      alongMm: 500,
    })
  })

  it('finds no face beyond either end of a slanted wall', () => {
    expect(hitTestWallFace([slanted], { x: 700, y: 600 }, TOLERANCE_MM)).toBeNull()
    expect(hitTestWallFace([slanted], { x: 4300, y: 5400 }, TOLERANCE_MM)).toBeNull()
  })

  it('finds no face on a zero-length wall', () => {
    expect(hitTestWallFace([point], { x: 500, y: 550 }, TOLERANCE_MM)).toBeNull()
  })
})

describe('marquee selection of walls', () => {
  const rect: PlanBounds = { min: { x: 0, y: 0 }, max: { x: 1000, y: 1000 } }
  const windowKeys = (target: WallSceneNode) =>
    elementsInRect(
      { graph: scene([target]), kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() },
      rect,
    ).map(elementKey)
  const crossingKeys = (target: WallSceneNode) =>
    elementsCrossingRect(
      { graph: scene([target]), kinds: BUILTIN_ELEMENT_KINDS, hiddenNodeIds: new Set() },
      rect,
    ).map(elementKey)
  const keyOf = (target: WallSceneNode) => elementKey(target.element)

  it('excludes from the window a wall whose start alone lies outside', () => {
    const target = wall('wall:a', { x: 1500, y: 500 }, { x: 500, y: 500 })

    expect(windowKeys(target)).toEqual([])
    expect(crossingKeys(target)).toEqual([keyOf(target)])
  })

  it('crosses a wall that passes through with both ends outside', () => {
    const target = wall('wall:a', { x: -500, y: 200 }, { x: 1500, y: 800 })

    expect(windowKeys(target)).toEqual([])
    expect(crossingKeys(target)).toEqual([keyOf(target)])
  })

  it('does not cross a slanted wall that only its bounding box overlaps', () => {
    const target = wall('wall:a', { x: 700, y: 1500 }, { x: 1500, y: 700 })

    expect(crossingKeys(target)).toEqual([])
  })

  it('selects a zero-length wall inside the rectangle in both modes', () => {
    expect(windowKeys(point)).toEqual([keyOf(point)])
    expect(crossingKeys(point)).toEqual([keyOf(point)])
  })

  it('ignores a zero-length wall outside the rectangle in both modes', () => {
    const target = wall('wall:a', { x: 2000, y: 500 }, { x: 2000, y: 500 })

    expect(windowKeys(target)).toEqual([])
    expect(crossingKeys(target)).toEqual([])
  })
})
