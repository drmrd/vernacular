import { act, fireEvent, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import {
  type ActiveFloorStore,
  type SelectionStore,
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
} from '../../bridge'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createStair,
  createWall,
  type Point,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import {
  canvasOfPlan,
  heldMask,
  heldPointer,
  type PressOptions,
  planPointer,
  planProbeElement,
  type Probed,
} from './plan-pointer-test-support'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { recordingContext } from './draw-plan-test-fixtures'
import { recordSentCommands } from './sent-commands-test-support'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { PlanView } from './plan-view'

export const GROUND = 'ground'
export const UPPER = 'upper'

/** An invented single-room plan: one wall with a door in it, a chair, and a stair. */
export const WALL_START: Point = { x: 0, y: 0 }
export const WALL_END: Point = { x: 6000, y: 0 }
export const DOOR_CENTER: Point = { x: 2000, y: 0 }
export const DOOR_WIDTH_MM = 900
export const CHAIR_CENTER: Point = { x: 4000, y: 2000 }
export const STAIR_CENTER: Point = { x: 1500, y: 3000 }

const WALL_ID = 'wall-a'
const DOOR_ID = 'door-a'
const CHAIR_ID = 'chair-a'
const STAIR_ID = 'stair-a'
// The radius of a painted handle; the dot at the hinge of a door is smaller.
const HANDLE_RADIUS_PX = 5

function projectWithOneOfEach(): Project {
  const project = createEmptyProject({
    name: 'Cottage',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const ground = createFloor('Ground', {
    id: GROUND,
    walls: [createWall(WALL_START, WALL_END, { id: WALL_ID })],
  })
  ground.openings = [
    createOpening({
      id: DOOR_ID,
      type: 'door-single',
      hostWallId: WALL_ID,
      position: DOOR_CENTER.x,
      width: DOOR_WIDTH_MM,
    }),
  ]
  ground.furniture = [
    createFurnitureInstance({
      id: CHAIR_ID,
      assetRef: { scope: 'project', contentHash: 'deadbeef' },
      position: CHAIR_CENTER,
      footprint: { width: 800, depth: 800 },
    }),
  ]
  project.floors = [ground, createFloor('Upper', { id: UPPER, elevation: 2700 })]
  project.stairs = [
    createStair({
      id: STAIR_ID,
      position: STAIR_CENTER,
      width: 1000,
      length: 2400,
      connection: { fromFloorId: GROUND, toFloorId: UPPER },
    }),
  ]
  return project
}

export interface Who {
  readonly pointerType: string
  readonly pointerId: number
  /** Whether a button is held, as on every event of a press and none of a plain move or the release. */
  readonly held: boolean
  /** The button of the press; the primary button when absent. */
  readonly button?: number
}

/** A place of the screen, which stays put while the view of the plan moves. */
export interface ClientPosition {
  readonly clientX: number
  readonly clientY: number
}

function pointerEventAt(
  client: ClientPosition,
  type: string,
  { pointerType, pointerId, held, button = 0 }: Who,
): MouseEvent {
  const buttons = held ? heldMask(button) : 0
  const event = new MouseEvent(type, { bubbles: true, ...client, button, buttons })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  Object.defineProperty(event, 'isPrimary', { value: true })
  return event
}

/** One pointer event on the plan canvas at a place of the screen. */
export function fireAtClient(type: string, client: ClientPosition, who: Who): void {
  fireEvent(canvasOfPlan(), pointerEventAt(client, type, who))
}

/** The pointer id of the mouse in these tests; a browser sends it on every pointer event. */
export const MOUSE_POINTER_ID = 1

/** The held pointer of the plan as a mouse, so that each of its events carries the pointer id. */
function mouseHeldPointer(probed: Probed) {
  const held = heldPointer(probed)
  const asMouse = (options: PressOptions = {}): PressOptions => ({
    pointerId: MOUSE_POINTER_ID,
    ...options,
  })
  const mouse = {
    pressDown: (point: Point, options?: PressOptions) => held.pressDown(point, asMouse(options)),
    touchDown: (point: Point, options?: PressOptions) => held.touchDown(point, asMouse(options)),
    dragTo: (point: Point, options?: PressOptions) => held.dragTo(point, asMouse(options)),
    release: (point: Point, options?: PressOptions) => held.release(point, asMouse(options)),
  }
  /** A press at `from`, a move, and a release at `to`. */
  const drag = (from: Point, to: Point): void => {
    mouse.pressDown(from)
    mouse.dragTo(to)
    mouse.release(to)
  }
  return { ...mouse, drag }
}

export type DraggableKind = 'wall' | 'opening' | 'furniture' | 'stair'

const SELECTED_ID: Record<DraggableKind, string> = {
  wall: `wall:${WALL_ID}`,
  opening: `opening:${DOOR_ID}`,
  furniture: `furniture:${CHAIR_ID}`,
  stair: `stair:${STAIR_ID}`,
}

interface ProvidersProps {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly activeFloor: ActiveFloorStore
  readonly children: ReactNode
}

function withDragPlanProviders({ session, selection, activeFloor, children }: ProvidersProps) {
  return (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider initialTool="select">
                <EditLayerProvider>
                  <ShellProviders>{children}</ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
}

/** Gives every canvas a context that records what the plan paints, which jsdom does not have. */
function recordThePaint() {
  const recorder = recordingContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  return recorder
}

/** The segments that the last paint of the plan stroked in the color of the wall guide. */
function lastPaintedGuide(recorder: ReturnType<typeof recordingContext>) {
  const earlierPaints = recorder.ops.slice(0, recorder.ops.lastIndexOf('clearRect'))
  const earlierSegments = earlierPaints.filter((op) => op === 'lineTo').length
  return recorder.segments
    .slice(earlierSegments)
    .filter(({ style }) => style === DEFAULT_PLAN_PALETTE.preview)
}

export interface DragPlanOptions {
  readonly beside?: ReactNode
  /** A plan to show in place of the invented one, with the element ids of that one. */
  readonly project?: Project
}

/** Whether the last paint of the plan drew a handle mark centered at a canvas position. */
function lastPaintedHandle(
  recorder: ReturnType<typeof recordingContext>,
  { clientX, clientY }: { clientX: number; clientY: number },
): boolean {
  const earlierPaints = recorder.ops.slice(0, recorder.ops.lastIndexOf('clearRect'))
  const earlierArcs = earlierPaints.filter((op) => op === 'arc').length
  return recorder.arcs
    .slice(earlierArcs)
    .some(
      ({ x, y, radius }) => radius === HANDLE_RADIUS_PX && Math.hypot(x - clientX, y - clientY) < 1,
    )
}

/** What the last paint of the plan shows. */
function paintReaders(
  recorder: ReturnType<typeof recordingContext>,
  clientOf: ReturnType<typeof planPointer>['clientOf'],
) {
  return {
    wallGuide: () => lastPaintedGuide(recorder),
    handlePaintedAt: (point: Point) => lastPaintedHandle(recorder, clientOf(point)),
  }
}

/**
 * The whole plan under the Select tool over the invented plan above, with the one element of
 * `kind` selected, snapping off, and a fixed zoom of 0.08 pixels to the millimeter, so a pointer
 * event lands on a known plan point. `dispatchedTypes` lists the commands sent since the mount,
 * whether by `dispatch` or in a transaction that committed (a discarded one sends none).
 */
export function mountDragPlan(kind: DraggableKind, { beside, project }: DragPlanOptions = {}) {
  const recorder = recordThePaint()
  const session = createEditorSession(project ?? projectWithOneOfEach())
  const sent = recordSentCommands(session)
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(GROUND)
  const probed: Probed = {}
  render(
    withDragPlanProviders({
      session,
      selection,
      activeFloor,
      children: (
        <>
          {planProbeElement(probed)}
          <PlanView />
          {beside}
        </>
      ),
    }),
  )
  const pointer = planPointer(probed, activeFloor)
  pointer.turnSnappingOff()
  act(() => selection.select(elementRefOf(SELECTED_ID[kind])))
  return {
    session,
    selection,
    ...pointer,
    ...mouseHeldPointer(probed),
    /** One pointer event of a kind of pointer (touch, pen, mouse) and a pointer id, with its button held. */
    fire: (type: string, point: Point, who: Who) =>
      fireAtClient(type, pointer.clientOf(point), who),
    dispatchedTypes: sent.types,
    ...paintReaders(recorder, pointer.clientOf),
    project: () => session.getProject(),
    wallEnd: () => session.getProject().floors[0]!.walls[0]!.end,
    door: () => session.getProject().floors[0]!.openings[0]!,
    chairPosition: () => session.getProject().floors[0]!.furniture[0]!.position,
    stairPosition: () => session.getProject().stairs[0]!.position,
  }
}

/** The text of the live readout pill the plan shows during a drag, or null when none is shown. */
export function readoutText(): string | null {
  return document.querySelector('.plan-overlay__readout')?.textContent ?? null
}

function interruptionOf(type: string, pointerId: number): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  return event
}

/** The system takes the capture of the pointer away from the plan, as a browser does. */
export function loseCapture(pointerId = MOUSE_POINTER_ID): void {
  fireEvent(canvasOfPlan(), interruptionOf('lostpointercapture', pointerId))
}

/** The browser cancels the pointer, as it does when a palm rests on a touch screen. */
export function cancelPointer(pointerId = MOUSE_POINTER_ID): void {
  fireEvent(canvasOfPlan(), interruptionOf('pointercancel', pointerId))
}
