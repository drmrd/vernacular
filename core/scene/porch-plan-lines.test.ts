import { describe, expect, it } from 'vitest'
import type { PlanPrimitive } from '../elements/plan-primitive'
import { createFloor } from '../model/factories'
import type { Porch, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../porch/porch-samples-test-support'
import {
  porchRailingPrimitives,
  porchRoofPrimitives,
  porchStepPrimitives,
} from './porch-plan-lines'
import { porchPlanPrimitives } from './porch-plan-primitives'
import { porchSceneNode, type PorchSceneNode } from './porch-scene-node'
import { roofPlanPrimitives } from './roof-plan-primitives'

const FLOOR_ID = 'floor-1'
const UPPER_FLOOR_ID = 'floor-2'
const RAISED_PIER_HEIGHT_MM = 750
const FLIGHT_WIDTH_MM = 1200
const FLIGHT_LENGTH_MM = 840
const TREAD_COUNT = 3
const EAVE_PIECE_COUNT = 6
const HIP_COUNT = 2
const GABLE_LINE_COUNT = 4
const NEAR = 6
const TREAD_DEPTH_MM = 280
const SINGLE_TREAD_DROP_MM = 950
const VISIBLE_FRACTION = 0.05

const context = {
  floor: createFloor('Ground', {
    id: FLOOR_ID,
    elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
    defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
  }),
  gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
}
const PLAN_CONTEXT = { floorId: FLOOR_ID }

function nodeOf(porch: Porch): PorchSceneNode {
  return porchSceneNode(porch, context)
}

function gabledOn(edgeIds: string[]): Porch {
  const porch = samplePorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) =>
      edgeIds.includes(edge.id) ? { ...edge, roofEdge: 'gable' as const } : edge,
    ),
  }
}

function roofLinesOf(porch: Porch): readonly PlanPrimitive[] {
  return porchRoofPrimitives(nodeOf(porch), PLAN_CONTEXT)
}

function strokedWith(primitives: readonly PlanPrimitive[], stroke: string): PlanPrimitive[] {
  return primitives.filter((primitive) => primitive.style.stroke === stroke)
}

function polyline(
  points: Point[],
  stroke: NonNullable<PlanPrimitive['style']['stroke']>,
): PlanPrimitive {
  return { shape: 'polyline', points, layer: 'belowWalls', style: { stroke } }
}

function stepsOnSouth(): PorchSteps {
  return { id: 'front-steps', edgeId: 'south', position: 3000, width: 1200, treadDepth: 280 }
}

function stepsOnWest(): PorchSteps {
  return { id: 'west-steps', edgeId: 'west', position: 1200, width: 1200, treadDepth: 280 }
}

/** The barbs of an arrowhead as distances behind the tip and to the left of the shaft. */
function barbsOf(head: PlanPrimitive, shaft: PlanPrimitive): { back: number; side: number }[] {
  const [start, tip] = shaft.points as [Point, Point]
  const length = Math.hypot(tip.x - start.x, tip.y - start.y)
  const direction = { x: (tip.x - start.x) / length, y: (tip.y - start.y) / length }
  expect(head.points).toHaveLength(3)
  expect(head.points[1]).toEqual(tip)
  return [head.points[0], head.points[2]].map((barb) => {
    const offset = { x: (barb as Point).x - tip.x, y: (barb as Point).y - tip.y }
    return {
      back: -(offset.x * direction.x + offset.y * direction.y),
      side: -offset.x * direction.y + offset.y * direction.x,
    }
  })
}

function expectArrowTo(primitives: readonly PlanPrimitive[], shaftPoints: [Point, Point]): void {
  const arrows = primitives.slice(TREAD_COUNT)
  expect(arrows).toHaveLength(2)
  const [shaft, head] = arrows as [PlanPrimitive, PlanPrimitive]
  expect(shaft).toEqual(polyline(shaftPoints, 'outline'))
  expect(head.shape).toBe('polyline')
  expect(head.layer).toBe('belowWalls')
  expect(head.style).toEqual({ stroke: 'outline' })
  const [first, second] = barbsOf(head, shaft) as [
    { back: number; side: number },
    { back: number; side: number },
  ]
  expect(first.back).toBeGreaterThan(0)
  expect(first.back).toBeLessThanOrEqual(FLIGHT_LENGTH_MM)
  expect(second.back).toBeCloseTo(first.back, NEAR)
  expect(Math.abs(first.side)).toBeGreaterThan(0)
  expect(Math.abs(first.side)).toBeLessThanOrEqual(FLIGHT_WIDTH_MM / 2)
  expect(second.side).toBeCloseTo(-first.side, NEAR)
}

describe('the railing in the plan of a porch', () => {
  it('draws each railing run as an outline polyline from its start to its end, below the walls', () => {
    const node = nodeOf(samplePorch())

    const primitives = porchRailingPrimitives(node)

    expect(node.railings.length).toBeGreaterThan(0)
    expect(primitives).toEqual(node.railings.map((run) => polyline([run.from, run.to], 'outline')))
  })
})

describe('the steps in the plan of a porch', () => {
  it('draws each tread as an outline polygon on its corners without a fill', () => {
    const node = nodeOf(samplePorch())

    const treads = porchStepPrimitives(node).filter((primitive) => primitive.shape === 'polygon')

    const expected = node.flights.flatMap((flight) => flight.treads.map((tread) => tread.corners))
    expect(treads).toHaveLength(TREAD_COUNT)
    expect(treads).toEqual(
      expected.map((corners) => ({
        shape: 'polygon',
        points: corners,
        layer: 'belowWalls',
        style: { stroke: 'outline' },
      })),
    )
  })

  it('points an arrow up the middle of a flight, from the lowest tread to the deck edge', () => {
    const primitives = porchStepPrimitives(nodeOf(samplePorch()))

    expectArrowTo(primitives, [
      { x: 3000, y: -FLIGHT_LENGTH_MM },
      { x: 3000, y: 0 },
    ])
  })

  it('points the arrow of a flight on another edge up to that edge of the deck', () => {
    const primitives = porchStepPrimitives(nodeOf(samplePorch({ steps: [stepsOnWest()] })))

    expectArrowTo(primitives, [
      { x: -FLIGHT_LENGTH_MM, y: 1200 },
      { x: 0, y: 1200 },
    ])
  })

  it('runs the arrow of a one-tread flight from that tread to the deck edge, tipped at the deck', () => {
    const node = nodeOf(samplePorch({ deckDrop: SINGLE_TREAD_DROP_MM, steps: [stepsOnSouth()] }))
    const [flight] = node.flights

    const primitives = porchStepPrimitives(node)

    expect(node.flights).toHaveLength(1)
    expect(flight?.treads).toHaveLength(1)
    const [tread, shaft, head] = primitives as [PlanPrimitive, PlanPrimitive, PlanPrimitive]
    expect(tread.points).toEqual(flight?.treads[0]?.corners)
    expect(shaft).toEqual(
      polyline(
        [
          { x: 3000, y: -TREAD_DEPTH_MM },
          { x: 3000, y: 0 },
        ],
        'outline',
      ),
    )
    expect(head.points[1]).toEqual({ x: 3000, y: 0 })
  })

  it('sets the barbs of the arrowhead visibly back and to the side of the shaft', () => {
    const primitives = porchStepPrimitives(nodeOf(samplePorch()))

    const [shaft, head] = primitives.slice(TREAD_COUNT) as [PlanPrimitive, PlanPrimitive]
    for (const barb of barbsOf(head, shaft)) {
      expect(barb.back).toBeGreaterThanOrEqual(FLIGHT_LENGTH_MM * VISIBLE_FRACTION)
      expect(Math.abs(barb.side)).toBeGreaterThanOrEqual(FLIGHT_WIDTH_MM * VISIBLE_FRACTION)
    }
  })

  it('lists each flight as its treads, then its arrow shaft, then its arrowhead', () => {
    const node = nodeOf(samplePorch({ steps: [stepsOnSouth(), stepsOnWest()] }))
    const expectedShapes = node.flights.flatMap((flight) => [
      ...flight.treads.map(() => 'polygon'),
      'polyline',
      'polyline',
    ])

    const primitives = porchStepPrimitives(node)

    expect(node.flights).toHaveLength(2)
    expect(primitives.map((primitive) => primitive.shape)).toEqual(expectedShapes)
    let next = 0
    for (const flight of node.flights) {
      const treads = primitives.slice(next, next + flight.treads.length)
      expect(treads.map((tread) => tread.points)).toEqual(
        flight.treads.map((tread) => tread.corners),
      )
      next += flight.treads.length + 2
    }
  })

  it('draws no arrow for a flight with no tread', () => {
    const node = nodeOf(samplePorch())
    const bare = { ...node, flights: node.flights.map((flight) => ({ ...flight, treads: [] })) }

    expect(node.flights.length).toBeGreaterThan(0)
    expect(porchStepPrimitives(bare)).toEqual([])
  })
})

describe('the roof lines in the plan of a porch', () => {
  it('draws one hidden polyline above the walls for each roof line, in order, with no fill', () => {
    const node = nodeOf(samplePorch())

    const primitives = porchRoofPrimitives(node, PLAN_CONTEXT)

    expect(primitives).toHaveLength(node.roof?.lines.length ?? Number.NaN)
    expect(primitives).toHaveLength(EAVE_PIECE_COUNT + HIP_COUNT)
    primitives.forEach((primitive) => {
      expect(primitive.shape).toBe('polyline')
      expect(primitive.points).toHaveLength(2)
      expect(primitive.layer).toBe('aboveWalls')
      expect(primitive.style.dash).toBe('hidden')
      expect(primitive.style.fill).toBeUndefined()
    })
  })

  it('draws the fills and lines of the roof below the rooms on the floor above', () => {
    const node = porchSceneNode(samplePorch(), { ...context, floorAboveId: UPPER_FLOOR_ID })

    const primitives = porchRoofPrimitives(node, { floorId: UPPER_FLOOR_ID })

    expect(new Set(primitives.map(({ shape }) => shape))).toEqual(new Set(['polygon', 'polyline']))
    expect(primitives.filter(({ layer }) => layer !== 'belowRooms')).toEqual([])
  })

  it('strokes the eaves and abutments as hidden lines and the hips as light hidden lines', () => {
    const primitives = roofLinesOf(samplePorch())

    expect(strokedWith(primitives, 'hiddenLine')).toHaveLength(EAVE_PIECE_COUNT)
    expect(strokedWith(primitives, 'lightHiddenLine').map((primitive) => primitive.points)).toEqual(
      [
        [
          { x: 6300, y: -300 },
          { x: 3600, y: 2400 },
        ],
        [
          { x: 2400, y: 2400 },
          { x: -300, y: -300 },
        ],
      ],
    )
  })

  it('equals the roof plan primitives of the roof node of each porch', () => {
    for (const porch of [samplePorch(), gabledOn(['east', 'west']), gabledOn(['south'])]) {
      const node = nodeOf(porch)

      const primitives = porchRoofPrimitives(node, PLAN_CONTEXT)

      expect(node.roof).toBeDefined()
      if (node.roof !== undefined) {
        expect(primitives).toEqual(roofPlanPrimitives(node.roof, PLAN_CONTEXT))
      }
    }
  })

  it('closes the rectangle of the roof with four hidden lines when east and west are gables', () => {
    const primitives = roofLinesOf(gabledOn(['east', 'west']))

    expect(primitives).toHaveLength(GABLE_LINE_COUNT)
    expect(strokedWith(primitives, 'hiddenLine')).toHaveLength(GABLE_LINE_COUNT)
    const ends = primitives.flatMap((primitive) => primitive.points)
    for (const corner of [
      { x: -300, y: -300 },
      { x: 6300, y: -300 },
      { x: 6300, y: 2400 },
      { x: -300, y: 2400 },
    ]) {
      expect(ends.filter((end) => end.x === corner.x && end.y === corner.y)).toHaveLength(2)
    }
    expect(ends).toHaveLength(GABLE_LINE_COUNT * 2)
  })

  it('draws the ridge of a roof that is gabled to the south as one light hidden line', () => {
    const primitives = roofLinesOf(gabledOn(['south']))

    expect(strokedWith(primitives, 'lightHiddenLine').map((primitive) => primitive.points)).toEqual(
      [
        [
          { x: 3000, y: 2400 },
          { x: 3000, y: -300 },
        ],
      ],
    )
  })

  it('gives no roof primitive to a porch without a roof', () => {
    const porch = samplePorch()
    delete porch.roof

    expect(roofLinesOf(porch)).toEqual([])
  })
})

describe('the roof lines mark in the plan of a porch', () => {
  it('is on every roof primitive, on the floor of the porch and the floor above', () => {
    const node = porchSceneNode(samplePorch(), { ...context, floorAboveId: UPPER_FLOOR_ID })

    for (const floorId of [FLOOR_ID, UPPER_FLOOR_ID]) {
      const primitives = porchRoofPrimitives(node, { floorId })

      expect(primitives.length).toBeGreaterThan(0)
      expect(primitives.filter((primitive) => !primitive.hidesWithRoofLines)).toEqual([])
    }
  })

  it('is on no deck, pier, column, railing, tread, or arrow', () => {
    const porch = samplePorch()
    const supports = { ...porch.supports!, pierHeight: RAISED_PIER_HEIGHT_MM }
    const node = nodeOf({ ...porch, supports })
    const parts = [node.piers, node.columns, node.railings, node.flights]

    const primitives = porchPlanPrimitives(node, PLAN_CONTEXT)

    expect(parts.filter((part) => part.length === 0)).toEqual([])
    expect(primitives.filter((primitive) => primitive.hidesWithRoofLines)).toEqual(
      porchRoofPrimitives(node, PLAN_CONTEXT),
    )
  })
})
