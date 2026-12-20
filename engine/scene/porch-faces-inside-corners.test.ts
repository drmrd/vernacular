import { describe, expect, it } from 'vitest'

import { pointInPolygon, type Point, type PorchSceneNode } from '../../core'
import type { Porch } from '../../core/model/porch'
import {
  entryBayPorch,
  insideCornerPorch,
  threeSidedPorch,
  wrapAroundPorch,
} from '../../core/porch/porch-inside-corner-samples-test-support'
import { storedFrom } from '../../core/porch/porch-samples-test-support'

import { buildPorchCover } from './porch-cover-builder'
import { buildPorchDeck } from './porch-deck-builder'
import {
  expectFaceCoversOutline,
  meshesDrawnWith,
  planFacing,
  planTrianglesOf,
  porchNodeOf,
} from './porch-node-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { meshesOf } from './wall-test-support'

const NOT_UP = -0.5
const UPRIGHT = 0.01
const ON_EDGE_MM = 0.5
const PROBE_MM = 10
const SOUTH_WALL_CORNER_FIRST = 2

/** Each porch, with the area of its deck worked out from its outline. */
const CASES: readonly (readonly [string, Porch, number])[] = [
  [
    'a porch in the angle of a house, 5000 by 2000 and 2000 by 2000',
    insideCornerPorch(),
    14_000_000,
  ],
  ['a porch around three sides, 14000 by 8000 less 10000 by 6000', threeSidedPorch(), 52_000_000],
  ['a porch with an entry bay, 8000 by 2000 and 2000 by 1500', entryBayPorch(), 19_000_000],
  [
    'a wrap-around porch stored from the far end of its south wall, 12000 by 2000 and 2000 by 6000',
    storedFrom(wrapAroundPorch(), SOUTH_WALL_CORNER_FIRST),
    36_000_000,
  ],
]

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const along = ((point.x - from.x) * dx + (point.y - from.y) * dy) / (dx * dx + dy * dy)
  const t = Math.min(1, Math.max(0, along))
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy))
}

function onOutlineEdge(outline: Point[], points: Point[]): boolean {
  return outline.some((from, index) => {
    const to = outline[(index + 1) % outline.length]!
    return points.every((point) => distanceToSegment(point, from, to) < ON_EDGE_MM)
  })
}

function deckOf(node: PorchSceneNode): { outline: Point[] } {
  if (node.deck === undefined) throw new Error('the porch has a deck')
  return node.deck
}

describe.each(CASES)('the faces of %s', (_name, porch, areaMm2) => {
  const node = porchNodeOf(porch)
  const { outline } = deckOf(node)
  const deck = buildPorchDeck(node, new RecordingProvider())
  const sides = meshesOf(deck)[1]!

  it('tiles the deck top with triangles that face up', () => {
    const [top] = meshesOf(deck)

    expectFaceCoversOutline(planTrianglesOf(top!), outline, { areaMm2, facing: 1 })
  })

  it('tiles the deck underside with triangles that face down', () => {
    const underside = planTrianglesOf(sides).filter((triangle) => triangle.normal.y < NOT_UP)

    expectFaceCoversOutline(underside, outline, { areaMm2, facing: -1 })
  })

  it('tiles the ceiling with triangles that face down', () => {
    const cover = buildPorchCover(node, new RecordingProvider(), undefined)
    const [ceiling] = meshesDrawnWith(cover, materialNameOf('trim', node.surfaces.ceiling))

    expectFaceCoversOutline(planTrianglesOf(ceiling!), node.ceiling!.outline, {
      areaMm2,
      facing: -1,
    })
  })

  it('builds the sides of the deck only along the outline, facing out of the porch', () => {
    const upright = planTrianglesOf(sides).filter(
      (triangle) => Math.abs(triangle.normal.y) < UPRIGHT,
    )

    expect(upright.length).toBeGreaterThan(0)
    for (const triangle of upright) {
      expect(onOutlineEdge(outline, triangle.corners)).toBe(true)
      const middle = {
        x: triangle.corners.reduce((sum, corner) => sum + corner.x, 0) / 3,
        y: triangle.corners.reduce((sum, corner) => sum + corner.y, 0) / 3,
      }
      const facing = planFacing(triangle.normal)
      const outside = { x: middle.x + facing.x * PROBE_MM, y: middle.y + facing.y * PROBE_MM }
      const inside = { x: middle.x - facing.x * PROBE_MM, y: middle.y - facing.y * PROBE_MM }
      expect(pointInPolygon(outside, outline)).toBe(false)
      expect(pointInPolygon(inside, outline)).toBe(true)
    }
  })
})
