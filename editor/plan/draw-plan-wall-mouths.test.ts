import { describe, expect, it } from 'vitest'
import { linePath, type Point, type WallSceneNode } from '../../core'
import { pointOnSegment } from '../../core/geometry/segment'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { DEFAULT_PLAN_SCALE, screenToWorld } from './viewport'

const VIEWPORT = { scale: DEFAULT_PLAN_SCALE }
const RUN_MM = 3000
const THICK_MM = 450
const HALF_THICK = THICK_MM / 2
/** The end of the thin wall stands on the face of the thick one, with this point in its middle. */
const MIDDLE_OF_THE_MOUTH: Point = { x: HALF_THICK, y: HALF_THICK }
const ON_LINE_MM = 1
const TENTHS_PER_MM = 10
const DIAGONAL_MM = 2121.32

type Line = readonly [Point, Point]

function wallNode(id: string, far: Point, thickness: number): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: `wall:${id}`,
    kind: 'wall',
    floorId: 'g',
    path: linePath({ x: 0, y: 0 }, far),
    thickness,
  })
}

/** A 450 mm wall along the x axis and a 114 mm wall that leaves its start at 45 degrees. */
const SHARP_CORNER = [
  wallNode('thick', { x: RUN_MM, y: 0 }, THICK_MM),
  wallNode('thin', { x: DIAGONAL_MM, y: DIAGONAL_MM }, 114),
]

const tenth = (value: number): number => Math.round(value * TENTHS_PER_MM) / TENTHS_PER_MM + 0

/** The lines that the sharp corner strokes in `ink`, in plan millimeters. */
function strokedLines(ink: string, selectedIds: readonly string[] = []): Line[] {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: SHARP_CORNER,
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set(selectedIds),
  })
  const toPlan = ([x, y]: [number, number]): Point => {
    const point = screenToWorld({ x, y }, VIEWPORT)
    return { x: tenth(point.x), y: tenth(point.y) }
  }
  return recorder.paintedPaths
    .filter(({ paint, style }) => paint === 'stroke' && style === ink)
    .flatMap(({ rings }) => rings)
    .flatMap((ring) => ring.slice(1).map((to, i): Line => [toPlan(ring[i]!), toPlan(to)]))
}

const acrossTheMouth = (lines: readonly Line[]): Line[] =>
  lines.filter(([from, to]) => pointOnSegment(MIDDLE_OF_THE_MOUTH, from, to, ON_LINE_MM))

const onTheFace = (fromX: number, toX: number): Line => [
  { x: fromX, y: HALF_THICK },
  { x: toX, y: HALF_THICK },
]

const BESIDE_THE_MOUTH: Line[] = [onTheFace(0, 144.4), onTheFace(305.6, RUN_MM)]

describe('drawPlan where a thin wall ends on the face of a thick one', () => {
  it('strokes the face beside the end of the thin wall and no line across it', () => {
    const lines = strokedLines(DEFAULT_PLAN_PALETTE.wall)

    expect(acrossTheMouth(lines)).toEqual([])
    expect(lines).toEqual(expect.arrayContaining(BESIDE_THE_MOUTH))
  })

  it('strokes the same lines of the thick wall in the selection color when it is selected', () => {
    const lines = strokedLines(DEFAULT_PLAN_PALETTE.selection, ['wall:thick'])

    const farFace: Line = [
      { x: 0, y: -HALF_THICK },
      { x: RUN_MM, y: -HALF_THICK },
    ]
    expect(acrossTheMouth(lines)).toEqual([])
    expect(lines).toHaveLength(3)
    expect(lines).toEqual(expect.arrayContaining([...BESIDE_THE_MOUTH, farFace]))
  })
})
