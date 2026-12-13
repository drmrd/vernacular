import { describe, expect, it } from 'vitest'
import { PLAN_INKS, type PlanPrimitive } from '../elements/plan-primitive'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'

const FLOOR_ID = 'floor-1'
const OTHER_FLOOR_ID = 'floor-2'
const COLUMN_WIDTH_MM = 150
const PIER_WIDTH_MM = 300
const RAISED_PIER_HEIGHT_MM = 750
const ROUND_COLUMN_CORNERS = 16
const TURNED_AXIS: Point = { x: 0.6, y: 0.8 }
const DEFAULT_DIGITS = 6

const context = {
  floor: createFloor('Ground', {
    id: FLOOR_ID,
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}

function nodeOf(porch: Porch): PorchSceneNode {
  return porchSceneNode(porch, context)
}

function withSupports(change: Partial<NonNullable<Porch['supports']>>): Porch {
  const porch = samplePorch()
  if (porch.supports === undefined) throw new Error('the sample porch has supports')
  return { ...porch, supports: { ...porch.supports, ...change } }
}

function planOf(node: PorchSceneNode): readonly PlanPrimitive[] {
  return porchPlanPrimitives(node, { floorId: FLOOR_ID })
}

/** Corners of a square of `width` around `center`, with its sides turned to `axis`. */
function turnedSquare(center: Point, width: number, axis: Point): Point[] {
  const half = width / 2
  return [
    { x: -half, y: -half },
    { x: half, y: -half },
    { x: half, y: half },
    { x: -half, y: half },
  ].map((corner) => ({
    x: center.x + corner.x * axis.x - corner.y * axis.y,
    y: center.y + corner.x * axis.y + corner.y * axis.x,
  }))
}

function expectCorners(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const corner of expected) {
    const near = actual.some(
      (point) =>
        Math.abs(point.x - corner.x) < 10 ** -DEFAULT_DIGITS &&
        Math.abs(point.y - corner.y) < 10 ** -DEFAULT_DIGITS,
    )
    expect(near, `a corner near (${corner.x}, ${corner.y})`).toBe(true)
  }
}

function polygonsAt(primitives: readonly PlanPrimitive[], layer: string): PlanPrimitive[] {
  return primitives.filter((primitive) => primitive.layer === layer)
}

describe('the plan primitives of a porch', () => {
  it('draws the deck outline first, below the walls, in the surface fill', () => {
    const node = nodeOf(samplePorch())

    const [deck] = planOf(node)

    expect(deck).toEqual({
      shape: 'polygon',
      points: node.deck?.outline,
      layer: 'belowWalls',
      style: { fill: 'surfaceFill', stroke: 'outline' },
    })
  })

  it('draws each square column turned to the porch axis, at the walls, in the cut fill', () => {
    const node = { ...nodeOf(samplePorch()), axis: TURNED_AXIS }

    const columns = polygonsAt(planOf(node), 'atWalls')

    expect(columns).toHaveLength(node.columns.length)
    columns.forEach((primitive, index) => {
      expect(primitive.shape).toBe('polygon')
      expect(primitive.style).toEqual({ fill: 'cutFill', stroke: 'outline' })
      const position = node.columns[index]?.position as Point
      expectCorners(primitive.points, turnedSquare(position, COLUMN_WIDTH_MM, TURNED_AXIS))
    })
  })

  it('draws each round column as a regular polygon on a circle of half the column width', () => {
    const node = nodeOf(withSupports({ shape: 'round' }))

    const columns = polygonsAt(planOf(node), 'atWalls')

    expect(columns).toHaveLength(node.columns.length)
    columns.forEach((primitive, index) => {
      const center = node.columns[index]?.position as Point
      const angles = primitive.points
        .map((point) => {
          expect(Math.hypot(point.x - center.x, point.y - center.y)).toBeCloseTo(
            COLUMN_WIDTH_MM / 2,
          )
          return Math.atan2(point.y - center.y, point.x - center.x)
        })
        .sort((a, b) => a - b)
      expect(angles).toHaveLength(ROUND_COLUMN_CORNERS)
      angles.slice(1).forEach((angle, step) => {
        expect(angle - (angles[step] as number)).toBeCloseTo((2 * Math.PI) / ROUND_COLUMN_CORNERS)
      })
    })
  })

  it('gives no primitive to piers that end under the deck', () => {
    const node = nodeOf(samplePorch())

    const primitives = planOf(node)

    expect(node.piers.length).toBeGreaterThan(0)
    expect(polygonsAt(primitives, 'belowWalls')).toHaveLength(1)
    expect(primitives).toHaveLength(1 + node.columns.length)
  })

  it('draws each pier that rises above the deck as an outline square, before the columns', () => {
    const node = {
      ...nodeOf(withSupports({ pierHeight: RAISED_PIER_HEIGHT_MM })),
      axis: TURNED_AXIS,
    }

    const primitives = planOf(node)

    const piers = primitives.slice(1, 1 + node.piers.length)
    expect(primitives).toHaveLength(1 + node.piers.length + node.columns.length)
    piers.forEach((primitive, index) => {
      expect(primitive.shape).toBe('polygon')
      expect(primitive.layer).toBe('belowWalls')
      expect(primitive.style).toEqual({ stroke: 'outline' })
      const position = node.piers[index]?.position as Point
      expectCorners(primitive.points, turnedSquare(position, PIER_WIDTH_MM, TURNED_AXIS))
    })
    primitives.slice(1 + node.piers.length).forEach((primitive) => {
      expect(primitive.layer).toBe('atWalls')
    })
  })

  it('gives the deck only when the porch has no supports', () => {
    const porch = samplePorch()
    delete porch.supports

    const primitives = planOf(nodeOf(porch))

    expect(primitives).toHaveLength(1)
    expect(primitives[0]?.layer).toBe('belowWalls')
  })

  it('carries only inks, never a color', () => {
    const node = nodeOf(withSupports({ pierHeight: RAISED_PIER_HEIGHT_MM }))

    const styles = planOf(node).map((primitive) => primitive.style)

    const inks = styles.flatMap((style) => [style.fill, style.stroke])
    inks.forEach((ink) => {
      if (ink !== undefined) expect(PLAN_INKS).toContain(ink)
    })
  })

  it('draws nothing for a floor other than the porch floor', () => {
    const node = nodeOf(samplePorch())

    expect(porchPlanPrimitives(node, { floorId: OTHER_FLOOR_ID })).toEqual([])
  })
})
