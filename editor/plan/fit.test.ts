import { describe, it, expect } from 'vitest'
import {
  BUILTIN_ELEMENT_KINDS,
  createFloor,
  linePath,
  porchSceneNode,
  roofSceneNode,
  type ChimneySceneNode,
  type PlanBounds,
  type Point,
  type RoomSceneNode,
  type UnderlaySceneNode,
  type WallSceneNode,
} from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import { SAMPLE_PORCH_CONTEXT, samplePorch } from '../../core/porch/porch-samples-test-support'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import {
  contentBounds,
  computeFitViewport,
  planContentPoints,
  planExtent,
  planFitBounds,
  requiredContentBounds,
} from './fit'
import { withoutBackdrop } from './plan-backdrop'
import { worldToScreen } from './viewport'

const WALL_THICKNESS_MM = 114
const HOST_FLOOR = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2700 })

function wall(id: string, start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: 'g',
    path: linePath(start, end),
    thickness: WALL_THICKNESS_MM,
  })
}

function room(id: string, polygon: Point[]): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId: 'g',
    polygon,
    clearPolygon: polygon,
    area: 0,
  })
}

function stackAt(corner: Point): ChimneySceneNode {
  const reach = 200
  return {
    id: 'chimney:stack:g',
    kind: 'chimney',
    element: { kind: 'chimney', id: 'stack' },
    chimneyId: 'stack',
    floorId: 'g',
    corners: [
      corner,
      { x: corner.x + reach, y: corner.y },
      { x: corner.x + reach, y: corner.y + reach },
      { x: corner.x, y: corner.y + reach },
    ],
    bottom: 0,
    top: 6000,
    surface: { kind: 'chimney', chimneyId: 'stack' },
    roofOver: false,
  }
}

function covers(box: PlanBounds, point: Point): boolean {
  return (
    box.min.x <= point.x && point.x <= box.max.x && box.min.y <= point.y && point.y <= box.max.y
  )
}

const WALL_A = wall('wall:a', { x: 0, y: 0 }, { x: 4000, y: 0 })
const WALL_B = wall('wall:b', { x: 4000, y: 0 }, { x: 4000, y: 3000 })
const ROOM_A = room('room:a', [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
  { x: 0, y: 3000 },
])

describe('contentBounds', () => {
  it('returns the axis-aligned bounds of the points', () => {
    expect(
      contentBounds([
        { x: 0, y: 0 },
        { x: 4000, y: 0 },
        { x: 4000, y: 3000 },
        { x: 1000, y: -500 },
      ]),
    ).toEqual({ min: { x: 0, y: -500 }, max: { x: 4000, y: 3000 } })
  })

  it('returns null when there are no points', () => {
    expect(contentBounds([])).toBeNull()
  })
})

describe('computeFitViewport', () => {
  it('fits the bounds within the padded canvas on the tighter axis and centers them', () => {
    const bounds = { min: { x: 0, y: 0 }, max: { x: 4000, y: 3000 } }

    const viewport = computeFitViewport(bounds, { width: 800, height: 600 }, 24)

    // Padding leaves 752 px wide by 552 px tall; the height axis is tighter,
    // so the scale fits 3000 mm into 552 px.
    expect(viewport.scale).toBeCloseTo(552 / 3000, 9)
    // The world center maps to the canvas center.
    const center = worldToScreen({ x: 2000, y: 1500 }, viewport)
    expect(center.x).toBeCloseTo(400, 6)
    expect(center.y).toBeCloseTo(300, 6)
  })

  it('orients the fitted content y-up so the world top sits at the top of the canvas', () => {
    const bounds = { min: { x: 0, y: 0 }, max: { x: 4000, y: 3000 } }

    const vp = computeFitViewport(bounds, { width: 800, height: 600 }, 24)

    // The world max-y corner (the top of the content) must land at a smaller
    // screen y than the world min-y corner (the bottom of the content).
    expect(worldToScreen({ x: 0, y: 3000 }, vp).y).toBeLessThan(worldToScreen({ x: 0, y: 0 }, vp).y)
  })

  it('keeps the scale within the zoom limits for a degenerate single-point bounds', () => {
    const bounds = { min: { x: 100, y: 100 }, max: { x: 100, y: 100 } }

    const viewport = computeFitViewport(bounds, { width: 800, height: 600 })

    expect(viewport.scale).toBeGreaterThan(0)
    expect(viewport.scale).toBeLessThanOrEqual(4)
  })
})

describe('planExtent', () => {
  it('returns null when nothing is drawn', () => {
    expect(planExtent([], [])).toBeNull()
  })

  it('measures the bounding width and height across walls and rooms', () => {
    const walls = [{ path: linePath({ x: 0, y: 0 }, { x: 5000, y: 0 }) }]
    const rooms = [
      {
        polygon: [
          { x: 0, y: 0 },
          { x: 4000, y: 0 },
          { x: 4000, y: 3000 },
          { x: 0, y: 3000 },
        ],
      },
    ]

    // The wall reaches further right than the room (5000 vs 4000) while the room
    // reaches further down than the wall (3000 vs 0), so the extent spans both.
    expect(planExtent(walls, rooms)).toEqual({ width: 5000, height: 3000 })
  })
})

describe('requiredContentBounds', () => {
  it('returns the axis-aligned bounds of a point set that is never empty', () => {
    expect(
      requiredContentBounds([
        { x: 200, y: 900 },
        { x: -300, y: 100 },
        { x: 50, y: 1400 },
      ]),
    ).toEqual({ min: { x: -300, y: 100 }, max: { x: 200, y: 1400 } })
  })
})

describe('planFitBounds', () => {
  it('boxes the walls and rooms of a floor that has nothing else as the wall and room points do', () => {
    const graph = sceneGraph({ walls: [WALL_A, WALL_B], rooms: [ROOM_A] })

    expect(planFitBounds(graph, BUILTIN_ELEMENT_KINDS)).toEqual(
      contentBounds(planContentPoints(graph.walls, graph.rooms)),
    )
  })

  it('widens the box to the eaves of a roof that overhangs the walls', () => {
    const roof = roofSceneNode(sampleRoof(HIP_KINDS), HOST_FLOOR)
    const roofFootprintWalls = [
      wall('wall:south', { x: 0, y: 0 }, { x: 10000, y: 0 }),
      wall('wall:north', { x: 0, y: 6000 }, { x: 10000, y: 6000 }),
    ]
    const graph = sceneGraph({ walls: roofFootprintWalls, elements: { roof: [roof] } })

    const box = planFitBounds(graph, BUILTIN_ELEMENT_KINDS)

    expect(box?.min.x).toBeLessThan(0)
    expect(box?.min.y).toBeLessThan(0)
    expect(box?.max.x).toBeGreaterThan(10000)
    expect(box?.max.y).toBeGreaterThan(6000)
  })

  it('widens the box to a porch outside the walls', () => {
    const porch = porchSceneNode(samplePorch(), {
      floor: createFloor('Ground', {
        id: 'floor-1',
        elevation: SAMPLE_PORCH_CONTEXT.floor.elevation,
        defaultCeilingHeight: SAMPLE_PORCH_CONTEXT.floor.defaultCeilingHeight,
      }),
      gradeElevation: SAMPLE_PORCH_CONTEXT.gradeElevation,
    })
    const graph = sceneGraph({ walls: [WALL_A], elements: { porch: [porch] } })
    const porchCorner = { x: 3000, y: 1200 }

    const box = planFitBounds(graph, BUILTIN_ELEMENT_KINDS)

    expect(box !== null && covers(box, porchCorner)).toBe(true)
    expect(box?.max.y).toBeGreaterThan(0)
  })

  it('widens the box to a stack that stands outside the walls', () => {
    const stack = stackAt({ x: 9000, y: 8000 })
    const graph = sceneGraph({ walls: [WALL_A], elements: { chimney: [stack] } })

    const box = planFitBounds(graph, BUILTIN_ELEMENT_KINDS)

    expect(box?.max).toEqual({ x: 9200, y: 8200 })
  })

  it('is not widened by an underlay larger than the plan once the backdrop is left out', () => {
    const underlay = sceneNode<UnderlaySceneNode>({
      id: 'underlay:u',
      kind: 'underlay',
      floorId: 'g',
      source: { kind: 'raster', image: { scope: 'project', contentHash: 'deadbeef' } },
      width: 4000,
      height: 3000,
      placement: { offset: { x: -20000, y: -20000 }, millimetersPerPixel: 10, rotation: 0 },
      opacity: 1,
      visible: true,
    })
    const graph = sceneGraph({ walls: [WALL_A, WALL_B], underlays: [underlay] })

    expect(planFitBounds(withoutBackdrop(graph), BUILTIN_ELEMENT_KINDS)).toEqual(
      contentBounds(planContentPoints([WALL_A, WALL_B], [])),
    )
  })

  it('gives null for a floor with no elements', () => {
    expect(planFitBounds(sceneGraph(), BUILTIN_ELEMENT_KINDS)).toBeNull()
  })
})

describe('planExtent beside a roof', () => {
  it('keeps reading the walls and rooms of a floor that also has a roof', () => {
    const roof = roofSceneNode(sampleRoof(HIP_KINDS), HOST_FLOOR)
    const graph = sceneGraph({
      walls: [WALL_A, WALL_B],
      rooms: [ROOM_A],
      elements: { roof: [roof] },
    })

    expect(planExtent(graph.walls, graph.rooms)).toEqual({ width: 4000, height: 3000 })
  })
})
