import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  distance,
  linePath,
  type OpeningSceneNode,
  type Point,
  solidTreatment,
  type Wall,
  type WallSceneNode,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { at, turned, wallOf } from '../../core/topology/partition-end-test-support'
import {
  areaOutsideWalls,
  coveredAreaOf,
  uncoveredArea,
} from '../../core/topology/wall-cover-test-support'
import { drawPlan, type DrawPlanOptions } from './draw-plan'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import type { DrawableOpening } from './draw-opening'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { screenToWorld } from './viewport'

const VIEWPORT = { scale: 0.1, offset: { x: 600, y: 400 } }
const RUN_MM = 4000

const tee = (partition: number, thickness: number): Wall[] => [
  wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], thickness),
  wallOf('partition', [at(0, -RUN_MM), at(0, 0)], partition),
]

const nodeOf = (wall: Wall): WallSceneNode => ({
  ...sampleWall,
  id: `wall:${wall.id}`,
  path: linePath(wall.start, wall.end),
  thickness: wall.thickness,
})

/** A cased opening of 900 mm in the through wall of a tee, its middle `x` mm past the junction. */
const doorwayAt = (x: number): DrawableOpening => ({
  node: sceneNode<OpeningSceneNode>({
    id: 'opening:doorway',
    kind: 'opening',
    floorId: 'g',
    type: 'cased-opening',
    center: at(x, 0),
    along: at(1, 0),
    normal: at(0, 1),
    width: 900,
    height: 2032,
    sillHeight: 0,
    hostThickness: 600,
    orientation: { hinge: 'start', facing: 'positive' },
    hostWallId: 'through',
  }),
  symbol: 'cased-opening',
  double: false,
  selected: false,
})

function drawnPlan(walls: readonly Wall[], options: Partial<DrawPlanOptions> = {}) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: walls.map(nodeOf),
    viewport: VIEWPORT,
    width: 1200,
    height: 800,
    selectedIds: new Set(),
    ...options,
  })
  return recorder
}

const inPlan = ([x, y]: [number, number]): Point => screenToWorld({ x, y }, VIEWPORT)

/** Every path that the plan fills in the color of cut walls, as rings in plan millimeters. */
function solidPaths(walls: readonly Wall[], options: Partial<DrawPlanOptions> = {}): Point[][][] {
  return drawnPlan(walls, options)
    .paintedPaths.filter(
      ({ paint, style }) => paint === 'fill' && style === DEFAULT_PLAN_PALETTE.poche,
    )
    .map(({ rings }) => rings.map((ring) => ring.map(inPlan)))
}

const FINISHES = new Map([
  ['through', '#9aa583'],
  ['covered', '#765576'],
  ['partition', '#4f7f9b'],
])

/** The painted band on the left face of each wall, as segments in whole plan millimeters. */
function finishBands(walls: readonly Wall[]): Map<string, Point[][]> {
  const recorder = drawnPlan(walls, {
    surfacePaint: {
      activeSurface: null,
      treatmentForFace: (wallId, side) =>
        side === 'left' ? solidTreatment(colorFromHex(FINISHES.get(wallId)!), 'matte') : undefined,
    },
  })
  const inWholeMm = (screen: [number, number]): Point => {
    const { x, y } = inPlan(screen)
    return at(Math.round(x), Math.round(y))
  }
  return new Map(
    [...FINISHES].map(([wallId, color]) => [
      wallId,
      recorder.segments
        .filter(({ style }) => style === color)
        .map(({ from, to }) => [inWholeMm(from), inWholeMm(to)]),
    ]),
  )
}

describe('the plan where one wall ends on another', () => {
  it.each([
    [114, 600],
    [114, 300],
    [114, 114],
    [200, 200],
    [600, 600],
  ])('paints a wall of %s mm on one of %s mm solid, turned or not', (partition, thickness) => {
    for (const degrees of [0, 33]) {
      const walls = turned(degrees).walls(tee(partition, thickness))
      const rings = solidPaths(walls).flat()

      expect(uncoveredArea(walls, rings)).toBeCloseTo(0, 0)
      expect(areaOutsideWalls(walls, rings)).toBeCloseTo(0, 0)
    }
  })

  it('paints the walls and the junction as one path, so that no seam shows between them', () => {
    expect(solidPaths(tee(114, 600))).toHaveLength(1)
  })

  it('paints the junction solid while one of its walls is selected', () => {
    const walls = tee(114, 600)

    const rings = solidPaths(walls, { selectedIds: new Set(['wall:through']) }).flat()

    expect(uncoveredArea(walls, rings)).toBeCloseTo(0, 0)
  })

  it('paints the finish of the partition whole where the wall it ends on covers another', () => {
    const [wide, partition] = tee(114, 600) as [Wall, Wall]
    const covered = wallOf('covered', [wide.start, wide.end], 300)

    const bands = finishBands([wide, covered, partition])

    expect(bands.get('partition')).toEqual([[at(-57, -RUN_MM), at(-57, 0)]])
    expect(bands.get('through')).toEqual([
      [at(-RUN_MM, 300), at(0, 300)],
      [at(0, 300), at(RUN_MM, 300)],
    ])
    expect(bands.get('covered')).toEqual([])
  })

  it('leaves a doorway clear that lies across the junction', () => {
    const walls = tee(114, 600)
    const clear = { wall: walls[0]!, from: RUN_MM - 400, to: RUN_MM + 500 }

    const rings = solidPaths(walls, { openings: [doorwayAt(50)] }).flat()

    expect(coveredAreaOf(clear, rings)).toBeCloseTo(0, 0)
    expect(uncoveredArea(walls, rings, [clear])).toBeCloseTo(0, 0)
  })

  it('strokes the one face that stands between the junction and a jamb, and no dot for the other', () => {
    const strokes = drawnPlan(tee(114, 600), { openings: [doorwayAt(490)] })
      .segments.filter(({ style }) => style === DEFAULT_PLAN_PALETTE.wall)
      .map(({ from, to }) => [inPlan(from), inPlan(to)] as const)

    const betweenJunctionAndJamb = strokes.filter((ends) => ends.every(({ x }) => x > -1 && x < 41))
    expect(betweenJunctionAndJamb.map((ends) => ends.map(({ y }) => Math.round(y)))).toEqual([
      [300, 300],
      [-300, 300],
    ])
    expect(strokes.filter(([from, to]) => distance(from, to) < 1)).toEqual([])
  })
})
