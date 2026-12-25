import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  OPENING_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  type Point,
} from '../../core'
import { sampleBay } from '../../core/bay/bay-test-support'
import { createEditorSession } from '../../session/testing'
import { useOpeningEditing } from './use-opening-editing'
import { clickTargetOver } from './click-target-test-support'
import { useOpeningResizing } from './use-opening-resizing'
import { worldToScreen, type Viewport } from './viewport'

afterEach(cleanup)

const FLOOR_ID = 'ground'
const HOST_WALL_ID = 'south'
const OPENING_ID = 'door-1'
const VIEWPORT: Viewport = { scale: 0.125 }
const SCOPE = { tool: 'select', activeFloorId: FLOOR_ID } as const

const DOOR_POSITION_MM = 1500
const DOOR_WIDTH_MM = 900
// The sample bay stands on the host wall from 2800 to 5200.
const BAY_START_MM = 2800
const BAY_END_MM = 5200
const FAR_END_MM = 7500

function sessionWithDoorAndBay(doorPosition = DOOR_POSITION_MM) {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const door = createOpening({
    id: OPENING_ID,
    type: 'door',
    hostWallId: HOST_WALL_ID,
    position: doorPosition,
    width: DOOR_WIDTH_MM,
  })
  project.floors = [
    {
      ...createFloor('Ground', {
        id: FLOOR_ID,
        walls: [createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: HOST_WALL_ID })],
      }),
      openings: [door],
      bays: [sampleBay({ hostWallId: HOST_WALL_ID })],
    },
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

function selectedDoor(session: ReturnType<typeof sessionWithDoorAndBay>) {
  const graph = session.getSceneGraph()
  return {
    graph,
    clickTargetAt: clickTargetOver(graph, VIEWPORT),
    selectedOpening: graph.openings.find(
      (node) => node.id === `${OPENING_NODE_PREFIX}${OPENING_ID}`,
    )!,
  }
}

const storedDoor = (session: ReturnType<typeof sessionWithDoorAndBay>) =>
  session.getProject().floors[0]!.openings[0]!

describe('dragging an opening toward a bay on its wall', () => {
  it('stops the opening flush against the near end of the bay', () => {
    const session = sessionWithDoorAndBay()
    const hook = renderHook(() =>
      useOpeningEditing({ session, ...selectedDoor(session), viewport: VIEWPORT, scope: SCOPE }),
    )

    act(() => void hook.result.current.onPointerDown(pointerAt({ x: DOOR_POSITION_MM, y: 0 })))
    act(() => hook.result.current.onPointerUp(pointerAt({ x: 4000, y: 0 })))

    expect(storedDoor(session).position).toBe(BAY_START_MM - DOOR_WIDTH_MM / 2)
  })

  it('stops the opening flush against the far end of the bay when it comes from beyond it', () => {
    const session = sessionWithDoorAndBay(FAR_END_MM)
    const hook = renderHook(() =>
      useOpeningEditing({ session, ...selectedDoor(session), viewport: VIEWPORT, scope: SCOPE }),
    )

    act(() => void hook.result.current.onPointerDown(pointerAt({ x: FAR_END_MM, y: 0 })))
    act(() => hook.result.current.onPointerUp(pointerAt({ x: 4000, y: 0 })))

    expect(storedDoor(session).position).toBe(BAY_END_MM + DOOR_WIDTH_MM / 2)
  })
})

describe('resizing an opening toward a bay on its wall', () => {
  it('stops the dragged jamb at the near end of the bay', () => {
    const session = sessionWithDoorAndBay()
    const hook = renderHook(() =>
      useOpeningResizing({
        session,
        ...selectedDoor(session),
        viewport: VIEWPORT,
        preferences: DEFAULT_METRIC_PREFERENCES,
        scope: SCOPE,
      }),
    )
    const endJamb = { x: DOOR_POSITION_MM + DOOR_WIDTH_MM / 2, y: 0 }
    const fixedJamb = DOOR_POSITION_MM - DOOR_WIDTH_MM / 2

    act(() => void hook.result.current.onPointerDown(pointerAt(endJamb)))
    act(() => hook.result.current.onPointerUp(pointerAt({ x: 4500, y: 0 })))

    expect(storedDoor(session)).toMatchObject({
      width: BAY_START_MM - fixedJamb,
      position: (BAY_START_MM + fixedJamb) / 2,
    })
  })
})
