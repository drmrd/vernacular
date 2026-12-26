import { act, cleanup, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { createClipboardStore, createSelectionStore } from '../../bridge'
import {
  DEFAULT_METRIC_PREFERENCES,
  OPENING_NODE_PREFIX,
  createEmptyProject,
  createFloor,
  createOpening,
  createWall,
  openingWouldOverlap,
  placeOpening,
  type Opening,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { OpeningToolProvider } from '../../editor/plan/opening-tool-context'
import {
  mountSelectionKeyboard,
  pressKey,
  settlePendingPaste,
} from '../../editor/plan/selection-keyboard-test-support'
import { clickTargetOver } from '../../editor/plan/click-target-test-support'
import { useOpeningEditing } from '../../editor/plan/use-opening-editing'
import { useOpeningPlacement } from '../../editor/plan/use-opening-placement'
import { useOpeningResizing } from '../../editor/plan/use-opening-resizing'
import { worldToScreen, type Viewport } from '../../editor/plan/viewport'
import { createEditorSession } from '../../session/testing'

afterEach(cleanup)

const FLOOR_ID = 'ground'
const HOST_WALL_ID = 'south'
const COPIED_WALL_ID = 'copied'
const VIEWPORT: Viewport = { scale: 0.125 }
const SCOPE = { tool: 'select', activeFloorId: FLOOR_ID } as const

const WALL_LENGTH_MM = 8000
const DOOR_WIDTH_MM = 900
const WEST_POSITION_MM = 1500
const EAST_POSITION_MM = 5000
const WEST_END_MM = WEST_POSITION_MM + DOOR_WIDTH_MM / 2
const EAST_END_MM = EAST_POSITION_MM + DOOR_WIDTH_MM / 2

function door(id: string, hostWallId: string, position: number): Opening {
  return createOpening({
    id,
    type: 'single-swing-door',
    hostWallId,
    position,
    width: DOOR_WIDTH_MM,
  })
}

function wall(id: string) {
  return createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id })
}

/** An editor on one wall with a door to the west and a door to the east. */
function editorWithTwoDoors() {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: FLOOR_ID, walls: [wall(HOST_WALL_ID)] })
  const openings = [
    door('door-west', HOST_WALL_ID, WEST_POSITION_MM),
    door('door-east', HOST_WALL_ID, EAST_POSITION_MM),
  ]
  project.floors = [{ ...floor, openings }]
  return {
    session: createEditorSession(project),
    selection: createSelectionStore(),
    floorId: FLOOR_ID,
  }
}

type Editor = ReturnType<typeof editorWithTwoDoors>

const openingsOf = ({ session }: Editor) => session.getProject().floors[0]!.openings

function overlappingIds(editor: Editor): string[] {
  const openings = openingsOf(editor)
  return openings
    .filter((opening) => openingWouldOverlap(opening, openings))
    .map((opening) => opening.id)
}

const canvas = document.createElement('canvas')
canvas.width = 800
canvas.height = 600
canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 600)
canvas.setPointerCapture = () => {}
canvas.releasePointerCapture = () => {}
canvas.hasPointerCapture = () => true

function pointerAt(alongWallMm: number): PointerEvent<HTMLCanvasElement> {
  const screen = worldToScreen({ x: alongWallMm, y: 0 }, VIEWPORT)
  return {
    clientX: screen.x,
    clientY: screen.y,
    button: 0,
    altKey: false,
    pointerId: 1,
    currentTarget: canvas,
  } as unknown as PointerEvent<HTMLCanvasElement>
}

function selectedEastDoor({ session }: Editor) {
  const graph = session.getSceneGraph()
  const id = `${OPENING_NODE_PREFIX}door-east`
  const selectedOpening = graph.openings.find((node) => node.id === id)!
  return { graph, selectedOpening, clickTargetAt: clickTargetOver(graph, VIEWPORT) }
}

describe('no path leaves two openings sharing a stretch of one wall', () => {
  it('pointer placement places nothing on a door', () => {
    const editor = editorWithTwoDoors()
    const hook = renderHook(
      () =>
        useOpeningPlacement({
          session: editor.session,
          graph: editor.session.getSceneGraph(),
          tool: 'place-opening',
          viewport: VIEWPORT,
          placementType: 'single-swing-door',
          selection: editor.selection,
        }),
      { wrapper: OpeningToolProvider },
    )

    act(() => void hook.result.current.onPointerDown(pointerAt(WEST_POSITION_MM)))

    expect(openingsOf(editor)).toHaveLength(2)
    expect(overlappingIds(editor)).toEqual([])
  })

  it('a pointer move stops the moved door flush against the other', () => {
    const editor = editorWithTwoDoors()
    const hook = renderHook(() =>
      useOpeningEditing({
        session: editor.session,
        ...selectedEastDoor(editor),
        viewport: VIEWPORT,
        scope: SCOPE,
      }),
    )

    act(() => void hook.result.current.onPointerDown(pointerAt(EAST_POSITION_MM)))
    act(() => hook.result.current.onPointerUp(pointerAt(WEST_POSITION_MM)))

    expect(openingsOf(editor)[1]!.position).toBe(WEST_END_MM + DOOR_WIDTH_MM / 2)
    expect(overlappingIds(editor)).toEqual([])
  })

  it('a pointer resize stops the dragged jamb at the other door', () => {
    const editor = editorWithTwoDoors()
    const hook = renderHook(() =>
      useOpeningResizing({
        session: editor.session,
        ...selectedEastDoor(editor),
        viewport: VIEWPORT,
        preferences: DEFAULT_METRIC_PREFERENCES,
        scope: SCOPE,
      }),
    )

    act(
      () => void hook.result.current.onPointerDown(pointerAt(EAST_POSITION_MM - DOOR_WIDTH_MM / 2)),
    )
    act(() => hook.result.current.onPointerUp(pointerAt(WEST_POSITION_MM)))

    expect(openingsOf(editor)[1]!.width).toBe(EAST_END_MM - WEST_END_MM)
    expect(overlappingIds(editor)).toEqual([])
  })

  it('an arrow key does not move a selected door along its wall', () => {
    const editor = editorWithTwoDoors()
    editor.selection.select(elementRefOf(`${OPENING_NODE_PREFIX}door-east`))
    mountSelectionKeyboard(editor)
    const before = openingsOf(editor)

    pressKey('ArrowLeft')

    expect(openingsOf(editor)).toEqual(before)
    expect(overlappingIds(editor)).toEqual([])
  })

  it('a paste of a copy whose doors share a stretch adds no such pair', async () => {
    const editor = editorWithTwoDoors()
    const clipboard = createClipboardStore()
    clipboard.write({
      walls: [wall(COPIED_WALL_ID)],
      openings: [
        door('copied-first', COPIED_WALL_ID, WEST_POSITION_MM),
        door('copied-second', COPIED_WALL_ID, WEST_END_MM),
      ],
      dimensions: [],
    })
    mountSelectionKeyboard(editor, { clipboard })

    pressKey('v', { ctrlKey: true })
    await act(() => settlePendingPaste())

    expect(overlappingIds(editor)).toEqual([])
  })

  it('a direct dispatch of a door onto a door is refused', () => {
    const editor = editorWithTwoDoors()

    const outcome = editor.session.dispatch(
      placeOpening(FLOOR_ID, door('door-added', HOST_WALL_ID, WEST_POSITION_MM)),
    )

    expect(outcome.status).toBe('rejected')
    expect(overlappingIds(editor)).toEqual([])
  })
})
