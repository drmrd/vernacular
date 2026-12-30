import { expect } from 'vitest'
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
import { DEFAULT_PLAN_PALETTE, type PlanPalette } from './plan-palette'
import { DEFAULT_PLAN_SCALE, worldToScreen, type ScreenPoint } from './viewport'

export const VIEWPORT = { scale: DEFAULT_PLAN_SCALE }

export const PALETTE = Object.fromEntries(
  Object.keys(DEFAULT_PLAN_PALETTE).map((field) => [field, `marker:${field}`]),
) as unknown as PlanPalette

/** One recorded call, with the screen point it touched when it touched one. */
export interface Event {
  op: string
  at?: ScreenPoint
  style?: string
}

/** A rectangle of the world, in millimeters. */
export interface Area {
  from: Point
  to: Point
}

export const STAIR_AREA: Area = { from: { x: 8000, y: 8000 }, to: { x: 14000, y: 16000 } }
export const WALL_AREA: Area = { from: { x: -500, y: -1500 }, to: { x: 1500, y: 1500 } }
export const FURNITURE_AREA: Area = { from: { x: 39000, y: -1000 }, to: { x: 41000, y: 1000 } }
export const DIMENSION_AREA: Area = { from: { x: 59000, y: -1000 }, to: { x: 62000, y: 1000 } }

export const MARKER_ORIGIN: Record<PlanLayer, Point> = {
  belowRooms: { x: 66000, y: 0 },
  belowWalls: { x: 70000, y: 0 },
  atWalls: { x: 74000, y: 0 },
  aboveWalls: { x: 78000, y: 0 },
  annotation: { x: 82000, y: 0 },
}

const MARKER_WIDTH = 1000
const MARKER_PEAK_X = 500
const MARKER_HEIGHT = 800
const MARKER_MARGIN = 100
const SECOND_ROOM_X = 20000

export function marker(layer: PlanLayer): PlacedPlanPrimitive {
  const { x, y } = MARKER_ORIGIN[layer]
  const points = [
    { x, y },
    { x: x + MARKER_WIDTH, y },
    { x: x + MARKER_PEAK_X, y: y + MARKER_HEIGHT },
  ]
  return {
    nodeId: `marker:${layer}`,
    primitive: { shape: 'polygon', points, layer, style: { stroke: 'outline' } },
  }
}

export function markerArea(layer: PlanLayer): Area {
  const { x, y } = MARKER_ORIGIN[layer]
  return {
    from: { x: x - MARKER_MARGIN, y: y - MARKER_MARGIN },
    to: { x: x + MARKER_WIDTH + MARKER_MARGIN, y: y + MARKER_HEIGHT + MARKER_MARGIN },
  }
}

export const ONE_MARKER_PER_LAYER = (
  ['belowRooms', 'belowWalls', 'atWalls', 'aboveWalls', 'annotation'] as const
).map(marker)

export const DOOR_NODE = sceneNode<OpeningSceneNode>({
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
export const DOOR: DrawableOpening = {
  node: DOOR_NODE,
  symbol: 'door-swing',
  double: false,
  selected: false,
}

export const STAIR = sceneNode<StairSceneNode>({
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

export const ARMCHAIR: DrawableFurniture = {
  instance: createFurnitureInstance({
    assetRef: { scope: 'user', contentHash: 'h' },
    position: { x: 40000, y: 0 },
    footprint: { width: 600, depth: 600 },
    name: 'Armchair',
  }),
  selected: false,
}

export const DIMENSION: DrawableDimension = {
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

export function planOptions(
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
    rooms: [{ ...rectangleRoom('room:r', SECOND_ROOM_X), name: 'Parlor' }],
    openings: [DOOR],
    stairs: [STAIR],
    furniture: [ARMCHAIR],
    dimensions: [DIMENSION],
    roomLabels: { preferences: DEFAULT_METRIC_PREFERENCES },
    ...(elementPrimitives === undefined ? {} : { elementPrimitives }),
    ...(selectedNodeIds === undefined ? {} : { selectedNodeIds }),
  }
}

export function drawn(
  elementPrimitives?: readonly PlacedPlanPrimitive[],
  selectedNodeIds?: ReadonlySet<string>,
) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, planOptions(elementPrimitives, selectedNodeIds))
  return recorder
}

export function drawnWithoutOpenings() {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, { ...planOptions(), openings: [] })
  return recorder
}

export function timeline(recorder: ReturnType<typeof recordingContext>): Event[] {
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

export function within(at: ScreenPoint | undefined, area: Area): boolean {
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

export function eventsIn(events: readonly Event[], area: Area): number[] {
  return events.flatMap((event, index) => (within(event.at, area) ? [index] : []))
}

export function firstIn(events: readonly Event[], area: Area): number {
  return eventsIn(events, area)[0] ?? -1
}

export function lastIn(events: readonly Event[], area: Area): number {
  return eventsIn(events, area).at(-1) ?? -1
}

export function indexOfText(
  events: readonly Event[],
  recorder: ReturnType<typeof drawn>,
  text: string,
) {
  const textIndex = recorder.texts.findIndex((entry) => entry.text === text)
  return events.flatMap((event, index) => (event.op === 'fillText' ? [index] : []))[textIndex]!
}

export function drawnWith(options: Partial<DrawPlanOptions>) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, { ...planOptions(ONE_MARKER_PER_LAYER), ...options })
  return recorder
}

export function strokesIn(recorder: ReturnType<typeof recordingContext>, style: string) {
  return recorder.strokes.filter((stroke) => stroke.style === style)
}

export function expectSameCalls(
  actual: ReturnType<typeof recordingContext>,
  expected: ReturnType<typeof recordingContext>,
) {
  expect(actual.ops).toEqual(expected.ops)
  expect(actual.segments).toEqual(expected.segments)
  expect(actual.fills).toEqual(expected.fills)
  expect(actual.strokes).toEqual(expected.strokes)
}
