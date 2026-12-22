import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent, ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  createEmptyProject,
  createFloor,
  createWall,
  type Point,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { SnapPreferencesProvider } from './snap-preferences-provider'
import { createSnapPreferencesStore } from './snap-preferences-store'
import { useWallEditing } from './use-wall-editing'
import { worldToScreen, type Viewport } from './viewport'

afterEach(cleanup)

const FLOOR_ID = 'ground'
const VIEWPORT: Viewport = { scale: 0.125 }

const DRAGGED_START: Point = { x: 0, y: 0 }
const DRAGGED_END: Point = { x: 3000, y: 0 }
// The corner where two other walls meet.
const JUNCTION: Point = { x: 6000, y: 1000 }

function sessionWithCorner() {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', {
      id: FLOOR_ID,
      walls: [
        createWall(DRAGGED_START, DRAGGED_END, { id: 'dragged' }),
        createWall(JUNCTION, { x: 8000, y: 1000 }, { id: 'across' }),
        createWall(JUNCTION, { x: 6000, y: 3000 }, { id: 'down' }),
      ],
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

// Snapping off, so the end lands where the pointer is released unless the join moves it.
function mountWithSnappingOff(snapping = false) {
  const session = sessionWithCorner()
  const snapStore = createSnapPreferencesStore()
  snapStore.setEnabled(snapping)
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SnapPreferencesProvider store={snapStore}>{children}</SnapPreferencesProvider>
  )
  const hook = renderHook(
    () => {
      const { walls } = session.getSceneGraph()
      return useWallEditing({
        session,
        selectedWall: walls.find((wall) => wall.id === 'wall:dragged')!,
        walls,
        viewport: VIEWPORT,
        preferences: DEFAULT_METRIC_PREFERENCES,
        scope: { tool: 'select', activeFloorId: null },
      })
    },
    { wrapper },
  )
  const draggedWall = () => session.getProject().floors[0]!.walls[0]!
  return { hook, draggedWall }
}

describe('dragging a wall end with the pointer near a junction', () => {
  it('stores an end released 0.5 mm from a junction at the junction exactly', () => {
    const { hook, draggedWall } = mountWithSnappingOff()
    const halfMillimeterAway: Point = { x: JUNCTION.x + 0.3, y: JUNCTION.y + 0.4 }

    act(() => void hook.result.current.onPointerDown(pointerAt(DRAGGED_END)))
    act(() => hook.result.current.onPointerUp(pointerAt(halfMillimeterAway)))

    expect(draggedWall()).toMatchObject({ start: DRAGGED_START, end: JUNCTION })
  })

  it("keeps an end released 0.5 mm from the wall's own other end where it was released", () => {
    const { hook, draggedWall } = mountWithSnappingOff()
    const nearOwnStart: Point = { x: DRAGGED_START.x + 0.3, y: DRAGGED_START.y + 0.4 }

    act(() => void hook.result.current.onPointerDown(pointerAt(DRAGGED_END)))
    act(() => hook.result.current.onPointerUp(pointerAt(nearOwnStart)))

    expect(draggedWall().start).toEqual(DRAGGED_START)
    expect(draggedWall().end.x).toBeCloseTo(nearOwnStart.x, 6)
    expect(draggedWall().end.y).toBeCloseTo(nearOwnStart.y, 6)
  })
})

describe('holding or releasing Alt during the drag of a wall end', () => {
  const OFF_AXIS: Point = { x: 3000, y: 400 }

  function pressAlt(altKey: boolean) {
    act(
      () => void window.dispatchEvent(new KeyboardEvent(altKey ? 'keydown' : 'keyup', { altKey })),
    )
  }

  it('moves the previewed end onto the free angle and back at once, with no pointer move', () => {
    const { hook } = mountWithSnappingOff(true)
    act(() => void hook.result.current.onPointerDown(pointerAt(DRAGGED_END)))
    act(() => hook.result.current.onPointerMove(pointerAt(OFF_AXIS)))
    expect(hook.result.current.preview?.end).toEqual({ x: 3000, y: 0 })

    pressAlt(true)
    expect(hook.result.current.preview?.end).toEqual(OFF_AXIS)

    pressAlt(false)
    expect(hook.result.current.preview?.end).toEqual({ x: 3000, y: 0 })
  })
})
