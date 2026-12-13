import { describe, expect, it } from 'vitest'

import {
  BUILTIN_ELEMENT_KINDS,
  elementPlanPrimitives,
  nodesOf,
  roofKind,
  type Point,
  type PlacedPlanPrimitive,
} from '../../core'
import { SvgPlanExporter } from '../../core/export/svg/svg-plan-exporter'
import { drawPlan } from '../../editor/plan/draw-plan'
import { recordingContext } from '../../editor/plan/draw-plan-test-fixtures'
import { PLAN_INK_WIDTH } from '../../editor/plan/plan-ink'
import { DEFAULT_PLAN_PALETTE } from '../../editor/plan/plan-palette'
import { buildDrawOptions } from '../../editor/plan/plan-scene'
import { emptyScene } from '../../editor/plan/plan-scene-test-support'
import { screenToWorld, type Viewport } from '../../editor/plan/viewport'
import {
  GROUND_ID,
  UPPER_ID,
  graphOfProject,
  houseProject,
} from './roof-and-chimney-in-the-scene-test-support'

const PALETTE = DEFAULT_PLAN_PALETTE
const SHOWN = { showGrid: false, showDimensions: true, showRoofLines: true }
const ROOF_LINES_OFF = { ...SHOWN, showRoofLines: false }
const SVG_LIGHT_LINE = '#888888'
const SVG_WALL_INK = '#222222'
const PRECISION = 3
const STACK_CORNERS = 4
const EAVE_LIKE: ReadonlySet<string> = new Set(['eave', 'rake', 'abutment'])

const graph = graphOfProject(houseProject())
const [roof] = nodesOf(graph, roofKind)
const roofLineStyles = (roof?.lines ?? []).map((line) =>
  EAVE_LIKE.has(line.kind) ? PALETTE.wall : PALETTE.lightLine,
)

function primitivesOn(floorId: string): readonly PlacedPlanPrimitive[] {
  return elementPlanPrimitives(graph, BUILTIN_ELEMENT_KINDS, { floorId })
}

function drawn(floorId: string, overlay = SHOWN) {
  const scene = { ...emptyScene(), elementPrimitives: primitivesOn(floorId) }
  const recorder = recordingContext()
  drawPlan(recorder.ctx, { ...buildDrawOptions(scene, PALETTE, overlay), rulers: false })
  return { recorder, viewport: scene.viewport }
}

/** The roof lines of a recording: the strokes at the annotation weight. */
function roofStrokes(recorder: ReturnType<typeof recordingContext>) {
  return recorder.strokes
    .map((stroke, index) => ({ ...stroke, dash: recorder.strokeDashes[index] ?? [] }))
    .filter((stroke) => stroke.width === PLAN_INK_WIDTH.annotation)
}

function stackStrokes(recorder: ReturnType<typeof recordingContext>) {
  return recorder.strokes.filter((stroke) => stroke.width === PLAN_INK_WIDTH.cut)
}

/**
 * What the canvas drew in world millimeters: the four corners of the stack, then each roof line.
 * The recording holds nothing else, because the scene has no wall, room, grid, or ruler.
 */
function canvasWorldDrawing(recorder: ReturnType<typeof recordingContext>, viewport: Viewport) {
  const toMillimeters = ([x, y]: [number, number]) => screenToWorld({ x, y }, viewport)
  const [first, ...rest] = recorder.segments
  const stackSegments = [first!, ...rest.slice(0, STACK_CORNERS - 2)]
  return {
    stack: [
      toMillimeters(first!.from),
      ...stackSegments.map((segment) => toMillimeters(segment.to)),
    ],
    lines: rest
      .slice(STACK_CORNERS - 2)
      .map((segment) => [toMillimeters(segment.from), toMillimeters(segment.to)]),
  }
}

function svgPointsOf(element: Element | null): Point[] {
  const numbers = (element?.getAttribute('points') ?? '').split(/[\s,]+/).map(Number)
  return Array.from({ length: numbers.length / 2 }, (_, index) => ({
    x: numbers[index * 2] ?? Number.NaN,
    y: numbers[index * 2 + 1] ?? Number.NaN,
  }))
}

/** The export's frame is the plan's, shifted in x and flipped and shifted in y. */
function toWorld(point: Point, anchor: { svg: Point; world: Point }): Point {
  return {
    x: point.x - anchor.svg.x + anchor.world.x,
    y: anchor.world.y - (point.y - anchor.svg.y),
  }
}

function expectSamePoints(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((point, index) => {
    expect(point.x).toBeCloseTo(expected[index]!.x, PRECISION)
    expect(point.y).toBeCloseTo(expected[index]!.y, PRECISION)
  })
}

describe('a roof and a stack in the plan canvas, on the upper floor', () => {
  const { recorder } = drawn(UPPER_ID)

  it('fills the stack as one closed path with the poche color', () => {
    expect(recorder.fills).toEqual([PALETTE.poche])
    expect(recorder.ops.filter((op) => op === 'closePath')).toHaveLength(1)
  })

  it('strokes the stack outline at the cut weight', () => {
    expect(stackStrokes(recorder)).toEqual([{ style: PALETTE.wall, width: PLAN_INK_WIDTH.cut }])
  })

  it('strokes every roof line dashed, at the annotation weight', () => {
    const strokes = roofStrokes(recorder)

    expect(strokes).toHaveLength(roofLineStyles.length)
    expect(strokes.length).toBeGreaterThan(0)
    expect(strokes.every((stroke) => stroke.dash.length > 0)).toBe(true)
  })

  it('inks each eave with the wall color and each ridge and hip with the light line color', () => {
    expect(roofStrokes(recorder).map((stroke) => stroke.style)).toEqual(roofLineStyles)
    expect(new Set(roofLineStyles)).toEqual(new Set([PALETTE.wall, PALETTE.lightLine]))
  })
})

describe('a roof and a stack in the plan canvas, on the ground floor', () => {
  const { recorder } = drawn(GROUND_ID)

  it('draws the stack and no roof line', () => {
    expect(recorder.fills).toEqual([PALETTE.poche])
    expect(stackStrokes(recorder)).toHaveLength(1)
    expect(roofStrokes(recorder)).toEqual([])
  })
})

describe('a roof and a stack in the plan canvas with the roof lines off', () => {
  it('draws no roof line and still draws the stack', () => {
    const { recorder } = drawn(UPPER_ID, ROOF_LINES_OFF)

    expect(roofStrokes(recorder)).toEqual([])
    expect(recorder.fills).toEqual([PALETTE.poche])
    expect(stackStrokes(recorder)).toHaveLength(1)
  })
})

describe('a roof and a stack in the SVG export of the upper floor', () => {
  const svg = new SvgPlanExporter().export(houseProject(), { floorIds: [UPPER_ID] }).content
  const svgDocument = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const polylines = [...svgDocument.querySelectorAll('polyline[data-node-id^="roof"]')]
  const stack = svgDocument.querySelector('polygon[data-node-id^="chimney:"]')
  const { recorder, viewport } = drawn(UPPER_ID)
  const canvas = canvasWorldDrawing(recorder, viewport)
  const anchor = { svg: svgPointsOf(stack)[0]!, world: canvas.stack[0]! }

  it('holds the stack corners that the canvas draws', () => {
    const corners = svgPointsOf(stack).map((point) => toWorld(point, anchor))

    expectSamePoints(corners, canvas.stack)
  })

  it('holds the line ends that the canvas draws, one polyline for each roof line', () => {
    expect(polylines).toHaveLength(canvas.lines.length)
    polylines.forEach((polyline, index) => {
      const ends = svgPointsOf(polyline).map((point) => toWorld(point, anchor))

      expectSamePoints(ends, canvas.lines[index]!)
    })
  })

  it('dashes every roof line in both outputs', () => {
    expect(polylines.length).toBeGreaterThan(0)
    expect(polylines.every((polyline) => polyline.hasAttribute('stroke-dasharray'))).toBe(true)
    expect(roofStrokes(recorder).every((stroke) => stroke.dash.length > 0)).toBe(true)
  })

  it('inks each eave with the wall ink and each ridge and hip with the light line color', () => {
    const colors = polylines.map((polyline) => polyline.getAttribute('stroke'))

    expect(colors).toEqual(
      roofLineStyles.map((style) => (style === PALETTE.wall ? SVG_WALL_INK : SVG_LIGHT_LINE)),
    )
    expect(roofStrokes(recorder).map((stroke) => stroke.style)).toEqual(roofLineStyles)
  })
})
