import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  linePath,
  pathEnd,
  pathStart,
  DEFAULT_METRIC_PREFERENCES,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  placeOpening,
} from '../../core'
import type { Point, SceneGraph, WallSceneNode } from '../../core'
import { createEditorSession } from '../../session/testing'
import { dragReadout, lengthReadout } from './drag-readout'
import { openingDragPosition } from './opening-drag'
import { openingJambs } from './opening-geometry'
import { placeOpeningTarget } from './place-opening'
import { createPlanWallGraphMemo, planWallGraph, strippedWallId } from './plan-wall-graph'
import { selectionGhostSegments } from './selection-entities'
import { useOpeningResizing } from './use-opening-resizing'
import { useWallEditing } from './use-wall-editing'
import { worldToScreen, type Viewport } from './viewport'
import { pickWallEndpoint } from './wall-editing'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const FLOOR_ID = 'ground'
const TOLERANCE_MM = 50
// Eight millimeters to the pixel, so a grab or snap radius spans a useful world distance.
const VIEWPORT: Viewport = { scale: 0.125 }

function node(id: string, start: Point, end: Point): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id,
    kind: 'wall',
    floorId: FLOOR_ID,
    path: linePath(start, end),
    thickness: 100,
  })
}

// A 3-4-5 slope: 5000 mm long, direction (0.6, 0.8).
const SLOPED = node('wall:a', { x: 100, y: 200 }, { x: 3100, y: 4200 })
const REVERSED = node('wall:a', pathEnd(SLOPED.path), pathStart(SLOPED.path))
const POINT_WALL = node('wall:a', { x: 100, y: 200 }, { x: 100, y: 200 })

function scene(walls: WallSceneNode[]): SceneGraph {
  return sceneGraph({
    nodes: [],
    walls,
    rooms: [],
    underlays: [],
    openings: [],
    dimensions: [],
    stairs: [],
    furniture: [],
  })
}

describe('dragging an opening along a sloped or zero-length host wall', () => {
  const sloped = createWall(pathStart(SLOPED.path), pathEnd(SLOPED.path), { id: 'a' })
  // 1000 mm along the sloped wall and 50 mm to one side of it.
  const beside = { x: 660, y: 1030 }

  it('measures the position along the slope from the wall start', () => {
    expect(openingDragPosition(sloped, beside)).toBeCloseTo(1000, 6)
  })

  it('measures from the other end of a reversed wall', () => {
    const reversed = createWall(pathEnd(SLOPED.path), pathStart(SLOPED.path), { id: 'a' })

    expect(openingDragPosition(reversed, beside)).toBeCloseTo(4000, 6)
  })

  it('does not clamp a position past the wall end', () => {
    expect(openingDragPosition(sloped, { x: 3700, y: 5000 })).toBeCloseTo(6000, 6)
  })

  it('stays at zero on a zero-length wall', () => {
    const zero = createWall(pathStart(POINT_WALL.path), pathEnd(POINT_WALL.path), { id: 'a' })

    expect(openingDragPosition(zero, beside)).toBe(0)
  })
})

describe('placing an opening on a sloped or zero-length wall', () => {
  const beside = { x: 676, y: 1018 }

  it.each([
    { shape: 'sloped', wall: SLOPED, world: beside, position: 1000 },
    { shape: 'reversed', wall: REVERSED, world: beside, position: 4000 },
    { shape: 'sloped, before its start', wall: SLOPED, world: { x: 82, y: 176 }, position: 0 },
    { shape: 'sloped, past its end', wall: SLOPED, world: { x: 3118, y: 4224 }, position: 5000 },
    { shape: 'zero-length', wall: POINT_WALL, world: { x: 120, y: 210 }, position: 0 },
  ])('keeps the position within a $shape wall', ({ wall, world, position }) => {
    const target = placeOpeningTarget(scene([wall]), world, TOLERANCE_MM)

    expect(target).toMatchObject({ floorId: FLOOR_ID, hostWallId: 'a' })
    expect(target?.position).toBeCloseTo(position, 6)
  })
})

describe('the plan wall graph of sloped and zero-length walls', () => {
  const onward = node('wall:b', pathEnd(SLOPED.path), { x: 6100, y: 4200 })
  const zero = node('wall:zero', { x: 9000, y: 9000 }, { x: 9000, y: 9000 })
  const expected = {
    vertices: [pathStart(SLOPED.path), pathEnd(SLOPED.path), pathEnd(onward.path)],
    edges: [
      { a: 0, b: 1, wallId: 'a' },
      { a: 1, b: 2, wallId: 'b' },
    ],
  }

  it('joins walls from start to end under their raw ids and skips a zero-length wall', () => {
    expect(planWallGraph([SLOPED, onward, zero])).toMatchObject(expected)
  })

  it('resolves the same graph through the memo and its coverage', () => {
    const walls = [SLOPED, onward, zero]
    const memo = createPlanWallGraphMemo()

    expect(memo(walls)).toMatchObject(expected)
    expect(memo.withCoverage?.(walls).graph).toBe(memo(walls))
  })

  it('strips the node prefix from a wall id', () => {
    expect(strippedWallId(SLOPED)).toBe('a')
  })
})

describe('ghost segments of sloped and zero-length walls', () => {
  it.each([
    { shape: 'sloped', wall: SLOPED },
    { shape: 'reversed', wall: REVERSED },
    { shape: 'zero-length', wall: POINT_WALL },
  ])('runs from the start of a $shape wall to its end', ({ wall }) => {
    expect(selectionGhostSegments(scene([wall]), new Set([wall.id]))).toEqual([
      { start: pathStart(wall.path), end: pathEnd(wall.path) },
    ])
  })
})

describe('picking an endpoint of a sloped or zero-length wall', () => {
  it.each([
    { shape: 'sloped', wall: SLOPED, near: { x: 118, y: 224 }, end: 'start' },
    { shape: 'sloped', wall: SLOPED, near: { x: 3082, y: 4176 }, end: 'end' },
    { shape: 'reversed', wall: REVERSED, near: { x: 118, y: 224 }, end: 'end' },
    { shape: 'zero-length', wall: POINT_WALL, near: { x: 118, y: 224 }, end: 'start' },
  ])('picks the $end of a $shape wall', ({ wall, near, end }) => {
    expect(pickWallEndpoint(wall, near, TOLERANCE_MM)).toBe(end)
  })

  it('picks neither end from the middle of a sloped wall', () => {
    expect(pickWallEndpoint(SLOPED, { x: 1600, y: 2200 }, TOLERANCE_MM)).toBeNull()
  })
})

function sessionWith(walls: [Point, Point][]) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', {
      id: FLOOR_ID,
      walls: walls.map(([start, end], index) => createWall(start, end, { id: `w${index}` })),
    }),
  ]
  return createEditorSession(project)
}

function buildCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = 800
  canvas.height = 600
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600)
  canvas.setPointerCapture = () => {}
  canvas.releasePointerCapture = () => {}
  canvas.hasPointerCapture = () => true
  return canvas
}

const canvas = buildCanvas()

function pointerAt(world: Point): PointerEvent<HTMLCanvasElement> {
  const screen = worldToScreen(world, VIEWPORT)
  return {
    clientX: screen.x,
    clientY: screen.y,
    button: 0,
    altKey: false,
    pointerId: 1,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

const ORIGIN: Point = { x: 0, y: 0 }
const SLOPE_END: Point = { x: 3000, y: 4000 }
// A second wall whose near end is the snap target of a drag.
const NEIGHBOR: [Point, Point] = [
  { x: 6000, y: 1000 },
  { x: 8000, y: 1000 },
]
const BESIDE_NEIGHBOR: Point = { x: 6016, y: 1008 }

function mountWallEditing(wall: [Point, Point]) {
  const session = sessionWith([wall, NEIGHBOR])
  const hook = renderHook(() => {
    const { walls } = session.getSceneGraph()
    return useWallEditing({
      session,
      selectedWall: walls[0]!,
      walls,
      viewport: VIEWPORT,
      preferences: DEFAULT_METRIC_PREFERENCES,
    })
  })
  const editedWall = () => session.getProject().floors[0]!.walls[0]!
  return { session, hook, editedWall }
}

describe('dragging an endpoint of a sloped wall', () => {
  it.each([
    { dragged: 'start', from: ORIGIN, fixed: SLOPE_END },
    { dragged: 'end', from: SLOPE_END, fixed: ORIGIN },
  ])('previews the wall from its fixed end while the $dragged moves', ({ from, fixed }) => {
    const { hook } = mountWallEditing([ORIGIN, SLOPE_END])

    act(() => void hook.result.current.onPointerDown(pointerAt(from)))
    act(() => void hook.result.current.onPointerMove(pointerAt(BESIDE_NEIGHBOR)))

    expect(hook.result.current.preview).toEqual({ start: fixed, end: NEIGHBOR[0] })
    expect(hook.result.current.readout).toEqual(
      dragReadout(fixed, NEIGHBOR[0], DEFAULT_METRIC_PREFERENCES),
    )
  })

  it.each([
    { dragged: 'start', from: ORIGIN, start: NEIGHBOR[0], end: SLOPE_END },
    { dragged: 'end', from: SLOPE_END, start: ORIGIN, end: NEIGHBOR[0] },
  ])('moves only the $dragged on release', ({ from, start, end }) => {
    const { hook, editedWall } = mountWallEditing([ORIGIN, SLOPE_END])

    act(() => void hook.result.current.onPointerDown(pointerAt(from)))
    act(() => hook.result.current.onPointerUp(pointerAt(BESIDE_NEIGHBOR)))

    expect(editedWall()).toMatchObject({ start, end })
  })

  it.each([
    { dragged: 'start', from: ORIGIN },
    { dragged: 'end', from: SLOPE_END },
  ])('changes nothing when the $dragged is released where it began', ({ from }) => {
    const { session, hook } = mountWallEditing([ORIGIN, SLOPE_END])
    const before = session.getProject()

    act(() => void hook.result.current.onPointerDown(pointerAt(from)))
    act(() => hook.result.current.onPointerUp(pointerAt(from)))

    expect(session.getProject()).toBe(before)
  })

  it('moves the start of a zero-length wall and leaves its end', () => {
    const { hook, editedWall } = mountWallEditing([ORIGIN, ORIGIN])

    act(() => void hook.result.current.onPointerDown(pointerAt(ORIGIN)))
    act(() => hook.result.current.onPointerUp(pointerAt(BESIDE_NEIGHBOR)))

    expect(editedWall()).toMatchObject({ start: NEIGHBOR[0], end: ORIGIN })
  })
})

// The point `alongMm` from the origin on the sloped wall, `offsetMm` to one side of it.
function onSlope(alongMm: number, offsetMm = 0): Point {
  return { x: 0.6 * alongMm - 0.8 * offsetMm, y: 0.8 * alongMm + 0.6 * offsetMm }
}

function mountOpeningResizing() {
  const session = sessionWith([[ORIGIN, SLOPE_END]])
  session.dispatch(
    placeOpening(
      FLOOR_ID,
      createOpening({
        id: 'o1',
        type: 'cased-opening',
        hostWallId: 'w0',
        position: 2500,
        width: 1000,
      }),
    ),
  )
  const hook = renderHook(() => {
    const graph = session.getSceneGraph()
    return useOpeningResizing({
      session,
      selectedOpening: graph.openings[0]!,
      graph,
      viewport: VIEWPORT,
      preferences: DEFAULT_METRIC_PREFERENCES,
    })
  })
  const jambs = openingJambs(session.getSceneGraph().openings[0]!)
  const opening = () => session.getProject().floors[0]!.openings![0]!
  return { hook, jambs, opening }
}

describe('resizing an opening on a sloped wall', () => {
  it('reads the width measured along the slope while a jamb is dragged', () => {
    const { hook, jambs } = mountOpeningResizing()
    const cursor = onSlope(3400, 40)

    act(() => void hook.result.current.onPointerDown(pointerAt(jambs.end)))
    act(() => void hook.result.current.onPointerMove(pointerAt(cursor)))

    const expected = lengthReadout(cursor, 1400, DEFAULT_METRIC_PREFERENCES)
    expect(hook.result.current.readout?.text).toBe(expected.text)
    expect(hook.result.current.readout?.anchor.x).toBeCloseTo(cursor.x, 6)
    expect(hook.result.current.readout?.anchor.y).toBeCloseTo(cursor.y, 6)
  })

  it.each([
    { release: 'short of the wall end', jamb: 'end', along: 3400, width: 1400, position: 2700 },
    { release: 'near the wall end', jamb: 'end', along: 4960, width: 3000, position: 3500 },
    { release: 'near the wall start', jamb: 'start', along: 40, width: 3000, position: 1500 },
  ] as const)('resizes to a release $release', ({ jamb, along, width, position }) => {
    const { hook, jambs, opening } = mountOpeningResizing()

    act(() => void hook.result.current.onPointerDown(pointerAt(jambs[jamb])))
    act(() => hook.result.current.onPointerUp(pointerAt(onSlope(along, 24))))

    expect(opening().width).toBeCloseTo(width, 6)
    expect(opening().position).toBeCloseTo(position, 6)
  })
})
