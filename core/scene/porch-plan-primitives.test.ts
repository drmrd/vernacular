import { describe, expect, it } from 'vitest'
import { PLAN_INKS, type PlanPrimitive } from '../elements/plan-primitive'
import { createFloor } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point } from '../model/types'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import {
  porchRailingPrimitives,
  porchRoofPrimitives,
  porchStepPrimitives,
} from './porch-plan-lines'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'

const FLOOR_ID = 'floor-1'
const OTHER_FLOOR_ID = 'floor-2'
const COLUMN_WIDTH_MM = 150
const PIER_WIDTH_MM = 300
const RAISED_PIER_HEIGHT_MM = 750
const ROUND_COLUMN_CORNERS = 16
const TURNED_AXIS: Point = { x: 0.6, y: 0.8 }
const CORNER_DIGITS = 6
const CORNER_STEP = (2 * Math.PI) / ROUND_COLUMN_CORNERS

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

/**
 * Corners of a square of half-width h around a center, turned to the axis (0.6, 0.8),
 * counterclockwise from the corner that starts at (-h, -h). Offsets from the center:
 * (-h, -h) -> (0.2h, -1.4h), (h, -h) -> (1.4h, 0.2h), (h, h) -> (-0.2h, 1.4h),
 * (-h, h) -> (-1.4h, -0.2h). For h = 75 the unit is 15 and 105; for h = 150 it is 30 and 210.
 */
function turnedSquare(center: Point, small: number, large: number): Point[] {
  return [
    { x: small, y: -large },
    { x: large, y: small },
    { x: -small, y: large },
    { x: -large, y: -small },
  ].map((offset) => ({ x: center.x + offset.x, y: center.y + offset.y }))
}

const TURNED_COLUMN_OFFSETS = [15, 105] as const
const TURNED_PIER_OFFSETS = [30, 210] as const

function signedArea(points: readonly Point[]): number {
  return (
    points.reduce((sum, point, index) => {
      const next = points[(index + 1) % points.length] as Point
      return sum + (point.x * next.y - next.x * point.y)
    }, 0) / 2
  )
}

function expectCorners(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  for (const corner of expected) {
    const near = actual.some(
      (point) =>
        Math.abs(point.x - corner.x) < 10 ** -CORNER_DIGITS &&
        Math.abs(point.y - corner.y) < 10 ** -CORNER_DIGITS,
    )
    expect(near, `a corner near (${corner.x}, ${corner.y})`).toBe(true)
  }
}

function primitivesOnLayer(primitives: readonly PlanPrimitive[], layer: string): PlanPrimitive[] {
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

    const columns = primitivesOnLayer(planOf(node), 'atWalls')

    expect(columns).toHaveLength(node.columns.length)
    columns.forEach((primitive, index) => {
      expect(primitive.shape).toBe('polygon')
      expect(primitive.style).toEqual({ fill: 'cutFill', stroke: 'outline' })
      const position = node.columns[index]?.position as Point
      expectCorners(primitive.points, turnedSquare(position, ...TURNED_COLUMN_OFFSETS))
      expect(signedArea(primitive.points)).toBeCloseTo(COLUMN_WIDTH_MM ** 2)
    })
  })

  it('draws each round column as a regular polygon on a circle of half the column width', () => {
    const node = nodeOf(withSupports({ shape: 'round' }))

    const columns = primitivesOnLayer(planOf(node), 'atWalls')

    expect(columns).toHaveLength(node.columns.length)
    columns.forEach((primitive, index) => {
      const center = node.columns[index]?.position as Point
      const angles = primitive.points.map((point) => {
        expect(Math.hypot(point.x - center.x, point.y - center.y)).toBeCloseTo(COLUMN_WIDTH_MM / 2)
        return Math.atan2(point.y - center.y, point.x - center.x)
      })
      expect(angles).toHaveLength(ROUND_COLUMN_CORNERS)
      angles.forEach((angle, index) => {
        const next = angles[(index + 1) % angles.length] as number
        const step = Math.atan2(Math.sin(next - angle), Math.cos(next - angle))
        expect(step).toBeCloseTo(CORNER_STEP)
      })
      const radius = COLUMN_WIDTH_MM / 2
      expect(signedArea(primitive.points)).toBeCloseTo(
        (ROUND_COLUMN_CORNERS / 2) * radius ** 2 * Math.sin(CORNER_STEP),
      )
    })
  })

  it('gives no primitive to piers that end under the deck', () => {
    const node = nodeOf(samplePorch())

    const primitives = planOf(node)

    expect(node.piers.length).toBeGreaterThan(0)
    expect(primitives.findIndex((primitive) => primitive.layer === 'atWalls')).toBe(1)
    expect(primitivesOnLayer(primitives, 'atWalls')).toHaveLength(node.columns.length)
  })

  it('draws each pier that rises above the deck as an outline square, before the columns', () => {
    const node = {
      ...nodeOf(withSupports({ pierHeight: RAISED_PIER_HEIGHT_MM })),
      axis: TURNED_AXIS,
    }

    const primitives = planOf(node)

    const piers = primitives.slice(1, 1 + node.piers.length)
    piers.forEach((primitive, index) => {
      expect(primitive.shape).toBe('polygon')
      expect(primitive.layer).toBe('belowWalls')
      expect(primitive.style).toEqual({ stroke: 'outline' })
      const position = node.piers[index]?.position as Point
      expectCorners(primitive.points, turnedSquare(position, ...TURNED_PIER_OFFSETS))
      expect(signedArea(primitive.points)).toBeCloseTo(PIER_WIDTH_MM ** 2)
    })
    const columns = primitives.slice(
      1 + node.piers.length,
      1 + node.piers.length + node.columns.length,
    )
    expect(primitivesOnLayer(primitives, 'atWalls')).toEqual(columns)
    expect(columns).toHaveLength(node.columns.length)
  })

  it('draws no pier and no column when the porch has no supports', () => {
    const porch = samplePorch()
    delete porch.supports

    const primitives = planOf(nodeOf(porch))

    expect(primitives[0]?.style).toEqual({ fill: 'surfaceFill', stroke: 'outline' })
    expect(primitivesOnLayer(primitives, 'atWalls')).toEqual([])
  })

  it.each([
    ['piers under the deck', samplePorch()],
    ['piers above the deck', withSupports({ pierHeight: RAISED_PIER_HEIGHT_MM })],
  ])(
    'follows the deck, piers, and columns with the railings, steps, and roof lines (%s)',
    (_name, porch) => {
      const node = nodeOf(porch)
      const drawnPiers = porch.supports?.pierHeight ? node.piers.length : 0
      const supportCount = 1 + drawnPiers
      const primitives = planOf(node)

      const lines = primitives.slice(supportCount + node.columns.length)

      expect(node.flights.length).toBeGreaterThan(0)
      expect(lines).toEqual([
        ...porchRailingPrimitives(node),
        ...porchStepPrimitives(node),
        ...porchRoofPrimitives(node, { floorId: FLOOR_ID }),
      ])
      expect(lines.map((primitive) => primitive.layer).at(-1)).toBe('aboveWalls')
    },
  )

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

describe('the plan primitives of the steps of a porch', () => {
  it('lists each flight of steps as its treads, then its arrow shaft, then its arrowhead', () => {
    const porch = samplePorch()
    const [front] = porch.steps ?? []
    if (front === undefined) throw new Error('the sample porch has steps')
    const node = nodeOf({
      ...porch,
      steps: [front, { ...front, id: 'side-steps', edgeId: 'west', position: 1200 }],
    })
    const roofLength = porchRoofPrimitives(node, { floorId: FLOOR_ID }).length
    const expectedShapes = node.flights.flatMap((flight) => [
      ...flight.treads.map(() => 'polygon'),
      'polyline',
      'polyline',
    ])

    const primitives = planOf(node)

    const start = 1 + node.columns.length + node.railings.length
    const steps = primitives.slice(start, primitives.length - roofLength)
    expect(node.flights).toHaveLength(2)
    expect(steps.map((primitive) => primitive.shape)).toEqual(expectedShapes)
    let next = 0
    for (const flight of node.flights) {
      const treads = steps.slice(next, next + flight.treads.length)
      expect(treads.map((tread) => tread.points)).toEqual(
        flight.treads.map((tread) => tread.corners),
      )
      next += flight.treads.length + 2
    }
  })
})
