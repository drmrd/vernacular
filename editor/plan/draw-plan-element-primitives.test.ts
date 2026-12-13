import { describe, it, expect } from 'vitest'
import {
  createFurnitureInstance,
  DEFAULT_METRIC_PREFERENCES,
  type DimensionSceneNode,
  type OpeningSceneNode,
  type PlacedPlanPrimitive,
  type PlanLayer,
  type Point,
  type StairSceneNode,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import type { DrawableDimension } from './draw-dimension'
import type { DrawableFurniture } from './draw-furniture'
import type { DrawableOpening } from './draw-opening'
import { drawPlan, type DrawPlanOptions } from './draw-plan'
import { recordingContext, rectangleRoom, sampleWall } from './draw-plan-test-fixtures'
import { PLAN_INK_EMPHASIS, PLAN_INK_WIDTH } from './plan-ink'
import { DEFAULT_PLAN_PALETTE, type PlanPalette } from './plan-palette'
import { DEFAULT_PLAN_SCALE, worldToScreen, type ScreenPoint } from './viewport'

const VIEWPORT = { scale: DEFAULT_PLAN_SCALE }

const PALETTE = Object.fromEntries(
  Object.keys(DEFAULT_PLAN_PALETTE).map((field) => [field, `marker:${field}`]),
) as unknown as PlanPalette

/** One recorded call, with the screen point it touched when it touched one. */
interface Event {
  op: string
  at?: ScreenPoint
  style?: string
}

/** A rectangle of the world, in millimeters. */
interface Area {
  from: Point
  to: Point
}

const STAIR_AREA: Area = { from: { x: 8000, y: 8000 }, to: { x: 14000, y: 16000 } }
const WALL_AREA: Area = { from: { x: -500, y: -1500 }, to: { x: 1500, y: 1500 } }
const FURNITURE_AREA: Area = { from: { x: 39000, y: -1000 }, to: { x: 41000, y: 1000 } }
const DIMENSION_AREA: Area = { from: { x: 59000, y: -1000 }, to: { x: 62000, y: 1000 } }

const MARKER_ORIGIN: Record<PlanLayer, Point> = {
  belowWalls: { x: 70000, y: 0 },
  atWalls: { x: 74000, y: 0 },
  aboveWalls: { x: 78000, y: 0 },
  annotation: { x: 82000, y: 0 },
}

function marker(layer: PlanLayer): PlacedPlanPrimitive {
  const { x, y } = MARKER_ORIGIN[layer]
  const points = [
    { x, y },
    { x: x + 1000, y },
    { x: x + 500, y: y + 800 },
  ]
  return {
    nodeId: `marker:${layer}`,
    primitive: { shape: 'polygon', points, layer, style: { stroke: 'outline' } },
  }
}

function markerArea(layer: PlanLayer): Area {
  const { x, y } = MARKER_ORIGIN[layer]
  return { from: { x: x - 100, y: y - 100 }, to: { x: x + 1100, y: y + 900 } }
}

const ONE_MARKER_PER_LAYER = (['belowWalls', 'atWalls', 'aboveWalls', 'annotation'] as const).map(
  marker,
)

const DOOR_NODE = sceneNode<OpeningSceneNode>({
  id: 'opening:a',
  kind: 'opening',
  floorId: 'g',
  type: 'single-swing-door',
  center: { x: 500, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: 800,
  height: 2032,
  sillHeight: 0,
  hostThickness: 114,
  orientation: { hinge: 'start', facing: 'positive' },
})
const DOOR: DrawableOpening = {
  node: DOOR_NODE,
  symbol: 'door-swing',
  double: false,
  selected: false,
}

const STAIR = sceneNode<StairSceneNode>({
  id: 'stair:s1',
  kind: 'stair',
  floorId: 'f',
  wellFloorId: 'f2',
  runType: 'straight',
  position: { x: 10000, y: 10000 },
  width: 1000,
  length: 3000,
  rotation: 0,
})

const ARMCHAIR: DrawableFurniture = {
  instance: createFurnitureInstance({
    assetRef: { scope: 'user', contentHash: 'h' },
    position: { x: 40000, y: 0 },
    footprint: { width: 600, depth: 600 },
    name: 'Armchair',
  }),
  selected: false,
}

const DIMENSION: DrawableDimension = {
  node: sceneNode<DimensionSceneNode>({
    id: 'dimension:d1',
    kind: 'dimension',
    floorId: 'g',
    start: { x: 60000, y: 0 },
    end: { x: 61000, y: 0 },
    offset: 200,
    length: 1000,
  }),
  selected: false,
}

function planOptions(
  elementPrimitives?: readonly PlacedPlanPrimitive[],
  selectedNodeIds?: ReadonlySet<string>,
): DrawPlanOptions {
  return {
    walls: [sampleWall],
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set<string>(),
    palette: PALETTE,
    rooms: [{ ...rectangleRoom('room:r', 20000), name: 'Parlor' }],
    openings: [DOOR],
    stairs: [STAIR],
    furniture: [ARMCHAIR],
    dimensions: [DIMENSION],
    roomLabels: { preferences: DEFAULT_METRIC_PREFERENCES },
    ...(elementPrimitives === undefined ? {} : { elementPrimitives }),
    ...(selectedNodeIds === undefined ? {} : { selectedNodeIds }),
  }
}

function drawn(
  elementPrimitives?: readonly PlacedPlanPrimitive[],
  selectedNodeIds?: ReadonlySet<string>,
) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, planOptions(elementPrimitives, selectedNodeIds))
  return recorder
}

function drawnWithoutOpenings() {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, { ...planOptions(), openings: [] })
  return recorder
}

function timeline(recorder: ReturnType<typeof recordingContext>): Event[] {
  const counts = { lineTo: 0, fillText: 0, arc: 0, fill: 0 }
  return recorder.ops.map((op): Event => {
    if (op === 'lineTo') {
      const [x, y] = recorder.segments[counts.lineTo++]!.to
      return { op, at: { x, y } }
    }
    if (op === 'fillText') return { op, at: recorder.texts[counts.fillText++]! }
    if (op === 'arc') return { op, at: recorder.arcs[counts.arc++]! }
    if (op === 'fill') return { op, style: recorder.fills[counts.fill++]! }
    return { op }
  })
}

function within(at: ScreenPoint | undefined, area: Area): boolean {
  if (at === undefined) return false
  const a = worldToScreen(area.from, VIEWPORT)
  const b = worldToScreen(area.to, VIEWPORT)
  return (
    at.x >= Math.min(a.x, b.x) &&
    at.x <= Math.max(a.x, b.x) &&
    at.y >= Math.min(a.y, b.y) &&
    at.y <= Math.max(a.y, b.y)
  )
}

function eventsIn(events: readonly Event[], area: Area): number[] {
  return events.flatMap((event, index) => (within(event.at, area) ? [index] : []))
}

function firstIn(events: readonly Event[], area: Area): number {
  return eventsIn(events, area)[0] ?? -1
}

function lastIn(events: readonly Event[], area: Area): number {
  return eventsIn(events, area).at(-1) ?? -1
}

function indexOfText(events: readonly Event[], recorder: ReturnType<typeof drawn>, text: string) {
  const textIndex = recorder.texts.findIndex((entry) => entry.text === text)
  return events.flatMap((event, index) => (event.op === 'fillText' ? [index] : []))[textIndex]!
}

describe('drawPlan element primitives', () => {
  const recorder = drawn(ONE_MARKER_PER_LAYER)
  const events = timeline(recorder)
  const roomFill = events.findIndex((event) => event.style === PALETTE.roomFill)

  it('finds every hand-written pass and every marker in the recording', () => {
    expect(roomFill).toBeGreaterThanOrEqual(0)
    expect(firstIn(events, STAIR_AREA)).toBeGreaterThanOrEqual(0)
    expect(events.findIndex((event) => event.op === 'arc')).toBeGreaterThanOrEqual(0)
    expect(firstIn(events, FURNITURE_AREA)).toBeGreaterThanOrEqual(0)
    expect(firstIn(events, DIMENSION_AREA)).toBeGreaterThanOrEqual(0)
  })

  it('draws the primitive below the walls after the room fill and before the stair', () => {
    const below = markerArea('belowWalls')

    expect(firstIn(events, below)).toBeGreaterThan(roomFill)
    expect(lastIn(events, below)).toBeLessThan(firstIn(events, STAIR_AREA))
  })

  it('draws the primitive at the walls after the wall faces and before the opening', () => {
    const atWalls = markerArea('atWalls')
    const wallFaceCount = eventsIn(timeline(drawnWithoutOpenings()), WALL_AREA).length
    const wallAreaCalls = eventsIn(events, WALL_AREA)
    const lastWallFace = wallAreaCalls[wallFaceCount - 1]!
    const firstOpeningCall = wallAreaCalls[wallFaceCount]!

    expect(firstIn(events, atWalls)).toBeGreaterThan(lastWallFace)
    expect(lastIn(events, atWalls)).toBeLessThan(firstOpeningCall)
  })

  it('draws the primitive above the walls after the furniture and before the labels and dimension', () => {
    const above = markerArea('aboveWalls')

    expect(firstIn(events, above)).toBeGreaterThan(lastIn(events, FURNITURE_AREA))
    expect(lastIn(events, above)).toBeLessThan(indexOfText(events, recorder, 'Parlor'))
    expect(lastIn(events, above)).toBeLessThan(firstIn(events, DIMENSION_AREA))
  })

  it('draws the annotation primitive after the dimension', () => {
    expect(firstIn(events, markerArea('annotation'))).toBeGreaterThan(
      lastIn(events, DIMENSION_AREA),
    )
  })
})

describe('drawPlan without element primitives', () => {
  it('records the same calls for an empty list as for an absent one, call for call', () => {
    const absent = drawn()
    const empty = drawn([])

    expect(empty.ops).toEqual(absent.ops)
    expect(empty.segments).toEqual(absent.segments)
    expect(empty.fills).toEqual(absent.fills)
    expect(empty.texts).toEqual(absent.texts)
    expect(empty.arcs).toEqual(absent.arcs)
    expect(empty.strokes).toEqual(absent.strokes)
  })
})

describe('drawPlan with a selected element drawn by primitives', () => {
  const recorder = drawn(ONE_MARKER_PER_LAYER, new Set(['marker:atWalls']))
  const selectionStrokes = recorder.strokes.filter((stroke) => stroke.style === PALETTE.selection)

  it('strokes the selected outline a second time in the selection color, one step heavier', () => {
    expect(selectionStrokes).toEqual([
      { style: PALETTE.selection, width: PLAN_INK_WIDTH.cut + PLAN_INK_EMPHASIS },
    ])
  })

  it('strokes it after every layer of primitives and after the dimension', () => {
    const events = timeline(recorder)
    const strokeOps = events.flatMap((event, index) => (event.op === 'stroke' ? [index] : []))
    const selectionStroke = strokeOps[recorder.strokes.indexOf(selectionStrokes[0]!)] ?? -1

    expect(selectionStroke).toBeGreaterThan(lastIn(events, markerArea('annotation')))
    expect(selectionStroke).toBeGreaterThan(lastIn(events, DIMENSION_AREA))
  })

  it('does not fill the selected outline again', () => {
    expect(recorder.fills).toEqual(drawn(ONE_MARKER_PER_LAYER).fills)
  })

  it('records the same calls for an empty selection as for an absent one, call for call', () => {
    const absent = drawn(ONE_MARKER_PER_LAYER)
    const empty = drawn(ONE_MARKER_PER_LAYER, new Set<string>())

    expect(empty.ops).toEqual(absent.ops)
    expect(empty.segments).toEqual(absent.segments)
    expect(empty.fills).toEqual(absent.fills)
    expect(empty.strokes).toEqual(absent.strokes)
  })
})
