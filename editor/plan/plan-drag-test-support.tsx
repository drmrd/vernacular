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
  type ProjectCommand,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import {
  canvasOfPlan,
  heldPointer,
  type PressOptions,
  planPointer,
  planProbeElement,
  type Probed,
} from '../elements/roof/roof-tool-plan-test-support'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { recordingContext } from './draw-plan-test-fixtures'
import { PlanView } from './plan-view'

export const GROUND = 'ground'
const UPPER = 'upper'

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
}

function pointerEventAt(
  client: { clientX: number; clientY: number },
  type: string,
  { pointerType, pointerId, held }: Who,
): MouseEvent {
  const event = new MouseEvent(type, { bubbles: true, ...client, button: 0, buttons: held ? 1 : 0 })
  Object.defineProperty(event, 'pointerType', { value: pointerType })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  Object.defineProperty(event, 'isPrimary', { value: true })
  return event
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
  return {
    pressDown: (point: Point, options?: PressOptions) => held.pressDown(point, asMouse(options)),
    touchDown: (point: Point, options?: PressOptions) => held.touchDown(point, asMouse(options)),
    dragTo: (point: Point, options?: PressOptions) => held.dragTo(point, asMouse(options)),
    release: (point: Point, options?: PressOptions) => held.release(point, asMouse(options)),
  }
}

/**
 * Lists the types of the commands that reached the history: each `dispatch`, and the commands that
 * a transaction held when it committed. A write that comes while a transaction is open commits it
 * first, so the transaction is listed before that write.
 */
function recordSentCommands(session: EditorSession): { types: () => string[] } {
  const types: string[] = []
  const realDispatch = session.dispatch.bind(session)
  const realBegin = session.beginTransaction.bind(session)
  let heldBy: { isOpen(): boolean; held: readonly ProjectCommand[] } | undefined
  const listHeld = (): void => {
    if (heldBy?.isOpen()) types.push(...heldBy.held.map((command) => command.type))
  }
  vi.spyOn(session, 'dispatch').mockImplementation((command) => {
    listHeld()
    types.push(command.type)
    return realDispatch(command)
  })
  vi.spyOn(session, 'beginTransaction').mockImplementation((description) => {
    listHeld()
    const transaction = realBegin(description)
    const record = { isOpen: () => transaction.isOpen(), held: [] as readonly ProjectCommand[] }
    heldBy = record
    return {
      ...transaction,
      dispatch(command) {
        record.held = [...record.held, command]
        return transaction.dispatch(command)
      },
      replace(commands) {
        record.held = [...commands]
        return transaction.replace(commands)
      },
      commit() {
        listHeld()
        return transaction.commit()
      },
      discard() {
        record.held = []
        transaction.discard()
      },
    }
  })
  return { types: () => [...types] }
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

/**
 * The whole plan under the Select tool over the invented plan above, with the one element of
 * `kind` selected, snapping off, and a fixed zoom of 0.08 pixels to the millimeter, so a pointer
 * event lands on a known plan point. `dispatchedTypes` lists the commands sent since the mount,
 * whether by `dispatch` or in a transaction that committed (a discarded one sends none).
 */
export function mountDragPlan(kind: DraggableKind) {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    recordingContext().ctx as never,
  )
  const session = createEditorSession(projectWithOneOfEach())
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
      fireEvent(canvasOfPlan(), pointerEventAt(pointer.clientOf(point), type, who)),
    dispatchedTypes: sent.types,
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
