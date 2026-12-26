import { act, fireEvent, render, screen } from '@testing-library/react'
import { vi } from 'vitest'
import {
  createActiveFloorStore,
  createSelectionStore,
  type ActiveFloorStore,
  type EditorSession,
  type SelectionStore,
} from '../../bridge'
import {
  createEmptyProject,
  createFloor,
  createWall,
  removeFloor,
  type Point,
  type Wall,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import type { ActiveToolValue, ToolId } from '../tools/active-tool-context'
import { PlanHarness } from './plan-view-wall-harness-test-support'
import type { ViewportValue } from './viewport-context'
import { worldToScreen } from './viewport'

export const GROUND = 'ground'
export const UPPER = 'upper'
const HOST_END_MM = 150
const CANVAS_WIDTH = 800
const CANVAS_HEIGHT = 600
const PLAN_OFFSET = 200

/** What the plan says when Backspace takes no wall back. */
export const NEWER_CHANGE = 'Another change is newer than this wall. Use Undo to go back.'

export function point(x: number, y = 0): Point {
  return { x, y }
}

export function hostWall(): Wall {
  return createWall(point(0), point(HOST_END_MM), { id: 'host' })
}

function projectWith(walls: Wall[]) {
  const project = createEmptyProject({
    name: 'House',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', { id: GROUND, walls }),
    createFloor('Upper', { id: UPPER }),
  ]
  return project
}

function stubCanvasBounds(canvas: HTMLElement): void {
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT),
  )
  Object.defineProperty(canvas, 'hasPointerCapture', { value: () => false })
}

function placeViewport(view: ViewportValue | undefined): ViewportValue {
  if (view === undefined) throw new Error('expected a viewport for the plan')
  act(() => view.setViewport({ scale: 1, offset: { x: PLAN_OFFSET, y: PLAN_OFFSET } }))
  return view
}

function planQueries(session: EditorSession, selection: SelectionStore) {
  return {
    session,
    selection,
    walls(): readonly Wall[] {
      return session.getProject().floors[0]?.walls ?? []
    },
    lastWallEnd() {
      return session.getProject().floors[0]?.walls.at(-1)?.end
    },
    allWallCount(): number {
      return session.getProject().floors.reduce((total, floor) => total + floor.walls.length, 0)
    },
  }
}

function floorControls(session: EditorSession, activeFloor: ActiveFloorStore) {
  return {
    changeFloor() {
      act(() => activeFloor.setActiveFloorId(UPPER))
    },
    removeUpperFloor() {
      act(() => {
        session.dispatch(removeFloor(UPPER))
      })
    },
    activeFloorId: () => activeFloor.getActiveFloorId(),
  }
}

/** Mounts the whole plan under the wall tool on a ground floor holding `walls`. */
export function mountPlan(walls: Wall[] = [hostWall()]) {
  const session = createEditorSession(projectWith(walls))
  const activeFloor = createActiveFloorStore(GROUND)
  const selection = createSelectionStore()
  let view: ViewportValue | undefined
  let tools: ActiveToolValue | undefined
  const { unmount } = render(
    <PlanHarness
      session={session}
      activeFloor={activeFloor}
      selection={selection}
      report={(value) => (view = value)}
      reportTool={(value) => (tools = value)}
    />,
  )
  const initialView = placeViewport(view)
  const canvas = screen.getByLabelText('Floor plan')
  stubCanvasBounds(canvas)
  const clientPoint = (x: number) => {
    const at = worldToScreen(point(x), view?.viewport ?? initialView.viewport)
    return { bubbles: true, clientX: at.x, clientY: at.y, button: 0 }
  }
  return {
    clickAt(x: number) {
      const pointer = clientPoint(x)
      fireEvent(canvas, new MouseEvent('pointermove', pointer))
      fireEvent(canvas, new MouseEvent('pointerdown', { ...pointer, buttons: 1 }))
      fireEvent(canvas, new MouseEvent('pointerup', pointer))
    },
    doubleClickAt(x: number) {
      fireEvent.doubleClick(canvas, clientPoint(x))
    },
    ...planQueries(session, selection),
    changeTool(tool: ToolId = 'select') {
      act(() => tools?.setTool(tool))
    },
    ...floorControls(session, activeFloor),
    unmount,
  }
}

/** Presses a key and reports whether the window listeners left it unclaimed. */
export function press(key: string, init: KeyboardEventInit = {}): boolean {
  return fireEvent.keyDown(window, { ...init, key })
}

export function announcementRegion(): HTMLElement {
  const status = screen
    .getAllByRole('status')
    .find((region) => region.getAttribute('aria-live') === 'polite')
  if (status === undefined) throw new Error('expected a polite announcement region for the plan')
  return status
}
