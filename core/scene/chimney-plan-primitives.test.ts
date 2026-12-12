import { describe, expect, it } from 'vitest'
import type { Point } from '../model/types'
import { chimneyPlanPrimitives } from './chimney-plan-primitives'
import type { ChimneySceneNode } from './chimney-scene-node'

const FIRST = 'floor-first'
const SECOND = 'floor-second'
const SECOND_ELEVATION = 3000
const STACK_TOP = 6000

const SQUARE: ChimneySceneNode['corners'] = [
  { x: 1000, y: 1000 },
  { x: 1600, y: 1000 },
  { x: 1600, y: 1400 },
  { x: 1000, y: 1400 },
]

const TURNED: ChimneySceneNode['corners'] = [
  { x: 1100, y: 900 },
  { x: 1700, y: 1250 },
  { x: 1500, y: 1600 },
  { x: 900, y: 1250 },
]

function stackNode(floorId: string, corners = SQUARE): ChimneySceneNode {
  return {
    id: `chimney:stack:${floorId}`,
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId,
    corners,
    bottom: floorId === FIRST ? 0 : -SECOND_ELEVATION,
    top: STACK_TOP,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

function pointsOf(corners: readonly Point[]): Point[] {
  return corners.map((corner) => ({ ...corner }))
}

describe('chimney plan primitives', () => {
  it('describes the stack as one filled, outlined polygon at the walls on its own floor', () => {
    const node = stackNode(FIRST)

    expect(chimneyPlanPrimitives(node, { floorId: FIRST })).toEqual([
      {
        shape: 'polygon',
        points: pointsOf(node.corners),
        layer: 'atWalls',
        style: { fill: 'cutFill', stroke: 'outline' },
      },
    ])
  })

  it('draws the stack as a solid outline, never dashed', () => {
    const [primitive] = chimneyPlanPrimitives(stackNode(FIRST), { floorId: FIRST })

    expect(primitive?.style).not.toHaveProperty('dash')
  })

  it('answers for its own floor only, so a two-floor stack gives each floor one polygon', () => {
    const lower = stackNode(FIRST)
    const upper = stackNode(SECOND)

    expect(chimneyPlanPrimitives(lower, { floorId: FIRST })).toHaveLength(1)
    expect(chimneyPlanPrimitives(lower, { floorId: SECOND })).toEqual([])
    expect(chimneyPlanPrimitives(upper, { floorId: SECOND })).toHaveLength(1)
    expect(chimneyPlanPrimitives(upper, { floorId: FIRST })).toEqual([])
  })

  it('keeps the turned corners of a rotated stack rather than an axis-aligned box', () => {
    const node = stackNode(FIRST, TURNED)

    const [primitive] = chimneyPlanPrimitives(node, { floorId: FIRST })

    expect(primitive?.points).toEqual(pointsOf(TURNED))
  })
})
