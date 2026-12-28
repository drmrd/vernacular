import { act, cleanup, fireEvent, renderHook, screen } from '@testing-library/react'
import type { PointerEvent, ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSurfaceSelectionStore, SurfaceSelectionProvider } from '../../bridge'
import {
  createEmptyProject,
  createFloor,
  createWall,
  DEFAULT_WALL_THICKNESS_MM,
  linePath,
  type Point,
  type Project,
  type WallSceneNode,
} from '../../core'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { GROUND, mountDragPlan } from './plan-drag-test-support'
import { usePlanHover } from './use-plan-hover'
import { useWallFacePlanHighlight } from './use-wall-face-plan-highlight'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const SCALES = [0.002, 0.02, 0.08, 1]
const NEAR_PX = 10
const FAR_PX = 14
const CLEAR_OF_BODY_PX = 2
const DRAG_PX = 40
const LONG_WALL_END: Point = { x: 60_000, y: 0 }
/** Far enough from both ends and the middle of the wall that no handle of the wall is near. */
const ALONG_WALL_MM = 20_000
const WALL_KEY = 'wall:wall-a'
const NO_HOST_WALL = 'No wall here to host the opening'

/** An invented plan of one 114 wall. */
function planOfOneWall(start: Point = { x: 0, y: 0 }, end: Point = LONG_WALL_END): Project {
  const project = createEmptyProject({
    name: 'Shed',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const walls = [createWall(start, end, { id: 'wall-a' })]
  project.floors = [createFloor('Ground', { id: GROUND, walls })]
  return project
}

function nearOf(scale: number): Point {
  return { x: ALONG_WALL_MM, y: -NEAR_PX / scale }
}

function farOf(scale: number): Point {
  const clearOfBody = DEFAULT_WALL_THICKNESS_MM / 2 + CLEAR_OF_BODY_PX / scale
  return { x: ALONG_WALL_MM, y: -Math.max(FAR_PX / scale, clearOfBody) }
}

function mountAt(scale: number, project: Project = planOfOneWall()) {
  const plan = mountDragPlan('wall', { project })
  plan.zoomTo(scale)
  return plan
}

function selectedByClickAt(scale: number, point: Point): string[] {
  const plan = mountAt(scale)
  act(() => plan.selection.clear())
  plan.pressAt(point)
  return [...plan.selection.getSelectedIds()]
}

describe.each(SCALES)('a pointer on the plan at a scale of %s', (scale) => {
  it('selects the wall with a click 10 px beside its centerline', () => {
    expect(selectedByClickAt(scale, nearOf(scale))).toEqual([WALL_KEY])
  })

  it('selects nothing with a click beyond the catch distance', () => {
    expect(selectedByClickAt(scale, farOf(scale))).toEqual([])
  })

  it.each([
    { where: '10 px beside', pointOf: nearOf, moves: true },
    { where: 'beyond the catch distance of', pointOf: farOf, moves: false },
  ])('drags the selected wall from $where it: $moves', ({ pointOf, moves }) => {
    const plan = mountAt(scale)
    const from = pointOf(scale)
    const before = plan.wallEnd()

    plan.dragFromTo(from, { x: from.x, y: from.y - DRAG_PX / scale })

    expect(plan.wallEnd().y !== before.y).toBe(moves)
  })

  it('places a door from 10 px beside the wall', () => {
    const plan = mountAt(scale)
    plan.changeTool('place-opening')

    plan.tapAt(nearOf(scale))

    expect(plan.project().floors[0]!.openings).toHaveLength(1)
  })

  it('finds no host wall for a door beyond the catch distance', () => {
    const plan = mountAt(scale)
    plan.changeTool('place-opening')

    plan.tapAt(farOf(scale))

    expect(plan.project().floors[0]!.openings).toHaveLength(0)
    expect(screen.queryAllByText(NO_HOST_WALL)).not.toHaveLength(0)
  })
})

describe('a click at the nearest zoom', () => {
  it('selects a 114 wall 50 mm from its centerline', () => {
    expect(selectedByClickAt(4, { x: ALONG_WALL_MM, y: -50 })).toEqual([WALL_KEY])
  })

  it('misses a 114 wall 60 mm from its centerline', () => {
    expect(selectedByClickAt(4, { x: ALONG_WALL_MM, y: -60 })).toEqual([])
  })
})

describe.each([0.02, 4])('the keyboard at a scale of %s', (scale) => {
  it.each([
    { distance: 140, placed: 1 },
    { distance: 160, placed: 0 },
  ])('places $placed door $distance mm from a wall', ({ distance, placed }) => {
    // The keyboard candidate starts at the plan origin, below the middle of this wall.
    const project = planOfOneWall({ x: -3000, y: distance }, { x: 3000, y: distance })
    const plan = mountAt(scale, project)
    plan.changeTool('place-opening')

    fireEvent.keyDown(window, { key: 'Enter' })

    expect(plan.project().floors[0]!.openings).toHaveLength(placed)
  })
})

function wallNode(thickness: number): WallSceneNode {
  return sceneNode<WallSceneNode>({
    id: WALL_KEY,
    kind: 'wall',
    floorId: GROUND,
    path: linePath({ x: 0, y: 0 }, LONG_WALL_END),
    thickness,
  })
}

/** A pointer move over a canvas at the screen origin, under a viewport with no pan. */
function pointerAt(point: Point, scale: number): PointerEvent<HTMLCanvasElement> {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, canvas.width, canvas.height)
  return {
    clientX: point.x * scale,
    clientY: -point.y * scale,
    buttons: 0,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

function hoveredAt(scale: number, point: Point): string | undefined {
  const graph = sceneGraph({ walls: [wallNode(DEFAULT_WALL_THICKNESS_MM)] })
  const none = new Set<string>()
  const { result } = renderHook(() =>
    usePlanHover({
      graph,
      selectedIds: none,
      tool: 'select',
      viewport: { scale },
      hiddenNodeIds: none,
    }),
  )
  act(() => result.current.onPointerMove(pointerAt(point, scale)))
  return result.current.hoveredId
}

describe.each(SCALES)('a hover at a scale of %s', (scale) => {
  it('names the wall 10 px beside its centerline', () => {
    expect(hoveredAt(scale, nearOf(scale))).toBe(WALL_KEY)
  })

  it('names nothing beyond the catch distance', () => {
    expect(hoveredAt(scale, farOf(scale))).toBeUndefined()
  })
})

/** The side of a 600 wall that a hover `offset` mm from its centerline highlights, if any. */
function highlightedSide(scale: number, offset: number): string | null {
  const store = createSurfaceSelectionStore()
  const selectedWall = wallNode(600)
  const { result } = renderHook(
    () =>
      useWallFacePlanHighlight({
        selectedWall,
        tool: 'select',
        viewport: { scale },
        outdoorFaces: [],
      }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <SurfaceSelectionProvider store={store}>{children}</SurfaceSelectionProvider>
      ),
    },
  )
  act(() => result.current.onPointerMove(pointerAt({ x: ALONG_WALL_MM, y: offset }, scale)))
  const surface = store.getHighlightedSurface()
  return surface?.kind === 'wall-face' ? surface.side : null
}

describe('the face highlight of a thick wall', () => {
  it.each([
    { where: 'between the faces, near the centerline', scale: 1, offset: 10, side: 'left' },
    { where: 'between the faces, on the other side', scale: 1, offset: -10, side: 'right' },
    { where: '500 mm beyond a face at a far zoom', scale: 0.02, offset: 800, side: 'left' },
    { where: '20 mm beyond a face at the nearest zoom', scale: 4, offset: 320, side: null },
  ])('gives $side $where', ({ scale, offset, side }) => {
    expect(highlightedSide(scale, offset)).toBe(side)
  })
})
