import { describe, expect, it } from 'vitest'
import { SAMPLE_BAY_CENTER_CORNERS, southBay } from '../bay/bay-house-test-support'
import type { PlanPrimitive } from '../elements/plan-primitive'
import type { Point } from '../model/types'
import { bayPlanPrimitives } from './bay-plan-primitives'
import type { BaySceneNode } from './bay-scene-node'
import { sceneNode } from './scene-node-test-support'

const GROUND = 'ground'
const HEAD_HEIGHT = 2200
const HEAD_STYLE = { stroke: 'hiddenLine', dash: 'hidden' }
// Half of the 150 mm host wall: a head line runs along each face of the wall.
const HALF_WALL = 75

/** The node of a bay of the sample house, with the outline, the span, and the thickness it is given. */
function bayNode(changes: Partial<BaySceneNode> = {}): BaySceneNode {
  return sceneNode<BaySceneNode>(
    {
      id: 'bay:bay-1',
      kind: 'bay',
      floorId: GROUND,
      hostWallId: 'south',
      outline: SAMPLE_BAY_CENTER_CORNERS,
      span: { from: 2800, to: 5200 },
      values: southBay({ headHeight: HEAD_HEIGHT }),
      fits: true,
      hostThickness: 150,
      ...changes,
    },
    { kind: 'bay', id: 'bay-1' },
  )
}

/** The two ends of every polyline, each pair in the order of the lower end first, so that direction does not matter. */
function lineEnds(primitives: readonly PlanPrimitive[]): Point[][] {
  return primitives.map((primitive) => {
    const first = primitive.points[0]!
    const last = primitive.points.at(-1)!
    return first.x < last.x || (first.x === last.x && first.y <= last.y)
      ? [first, last]
      : [last, first]
  })
}

function expectLines(primitives: readonly PlanPrimitive[], expected: Point[][]): void {
  const sorted = (lines: Point[][]) =>
    [...lines].sort((a, b) => a[0]!.y - b[0]!.y || a[0]!.x - b[0]!.x)
  expect(sorted(lineEnds(primitives))).toEqual(sorted(expected))
}

describe('the plan primitives of a bay that fits and has a head height', () => {
  it('are two dashed head lines above the walls, as the lines of a roof over the bay are drawn', () => {
    const primitives = bayPlanPrimitives(bayNode(), { floorId: GROUND })

    expect(primitives).toHaveLength(2)
    for (const primitive of primitives) {
      expect(primitive).toMatchObject({ shape: 'polyline', layer: 'aboveWalls', style: HEAD_STYLE })
    }
  })

  it('run along both faces of the wall over the span of the bay', () => {
    // The span is 2800 to 5200, and the wall is 150 thick, so the faces are at y = 75 and y = -75.
    const primitives = bayPlanPrimitives(bayNode(), { floorId: GROUND })

    expectLines(primitives, [
      [
        { x: 2800, y: -HALF_WALL },
        { x: 5200, y: -HALF_WALL },
      ],
      [
        { x: 2800, y: HALF_WALL },
        { x: 5200, y: HALF_WALL },
      ],
    ])
  })

  it('stand at the faces of a thicker wall', () => {
    const primitives = bayPlanPrimitives(bayNode({ hostThickness: 300 }), { floorId: GROUND })

    // Half of 300 is 150.
    expectLines(primitives, [
      [
        { x: 2800, y: -150 },
        { x: 5200, y: -150 },
      ],
      [
        { x: 2800, y: 150 },
        { x: 5200, y: 150 },
      ],
    ])
  })

  it('follow a wall that is drawn from its end to its start', () => {
    // The bay is 2400 wide at 2500 from the start of a wall that starts at x = 8000: x from 6700 to 4300.
    const outline = [
      { x: 6700, y: 0 },
      { x: 6100, y: -600 },
      { x: 4900, y: -600 },
      { x: 4300, y: 0 },
    ]

    const primitives = bayPlanPrimitives(bayNode({ outline, span: { from: 1300, to: 3700 } }), {
      floorId: GROUND,
    })

    expectLines(primitives, [
      [
        { x: 4300, y: -HALF_WALL },
        { x: 6700, y: -HALF_WALL },
      ],
      [
        { x: 4300, y: HALF_WALL },
        { x: 6700, y: HALF_WALL },
      ],
    ])
  })

  it('follow a wall that is not square to the axes', () => {
    // A wall from (0, 0) to (6000, 8000): direction (0.6, 0.8), 2400 wide at 5000 is 3800 to 6200.
    // The span ends at the centerline are (2280, 3040) and (3720, 4960). The normal (-0.8, 0.6)
    // times 75 is (-60, 45), so the two faces are those ends moved by (-60, 45) and by (60, -45).
    const outline = [
      { x: 2280, y: 3040 },
      { x: 3720, y: 4960 },
    ]

    const primitives = bayPlanPrimitives(bayNode({ outline, span: { from: 3800, to: 6200 } }), {
      floorId: GROUND,
    })

    expectLines(primitives, [
      [
        { x: 2220, y: 3085 },
        { x: 3660, y: 5005 },
      ],
      [
        { x: 2340, y: 2995 },
        { x: 3780, y: 4915 },
      ],
    ])
  })
})

describe('the plan primitives of a bay that does not draw a head line', () => {
  it('are none when the bay is open to the ceiling, with no head height', () => {
    const open = bayNode({ values: southBay() })

    expect(bayPlanPrimitives(open, { floorId: GROUND })).toEqual([])
  })

  it('are none on a floor that is not the floor of the bay', () => {
    expect(bayPlanPrimitives(bayNode(), { floorId: 'upper' })).toEqual([])
  })
})

describe('the plan primitives of a bay that does not fit', () => {
  // 7800 wide at 4000 on the south wall: 100 to 7900. Nothing is built, so the node has the two span ends.
  const setAside = bayNode({
    outline: [
      { x: 100, y: 0 },
      { x: 7900, y: 0 },
    ],
    span: { from: 100, to: 7900 },
    values: southBay({ width: 7800, headHeight: HEAD_HEIGHT }),
    fits: false,
  })

  it('are one dashed mark along the wall over the span of the bay', () => {
    const primitives = bayPlanPrimitives(setAside, { floorId: GROUND })

    expect(primitives).toHaveLength(1)
    expect(primitives[0]).toMatchObject({ shape: 'polyline', style: HEAD_STYLE })
    expectLines(primitives, [
      [
        { x: 100, y: 0 },
        { x: 7900, y: 0 },
      ],
    ])
  })

  it('are that mark and no head lines, whether or not the bay has a head height', () => {
    const noHeadHeight = { ...setAside, values: southBay({ width: 7800 }) }

    expect(bayPlanPrimitives(noHeadHeight, { floorId: GROUND })).toHaveLength(1)
  })

  it('are none on another floor', () => {
    expect(bayPlanPrimitives(setAside, { floorId: 'upper' })).toEqual([])
  })
})
