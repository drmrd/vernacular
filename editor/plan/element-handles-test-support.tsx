import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import {
  type ActiveFloorStore,
  type SelectionStore,
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  createSurfaceSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
} from '../../bridge'
import {
  createEmptyProject,
  createFloor,
  ROOF_KIND_ID,
  setRoofOutline,
  type Point,
  type Project,
  type Roof,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { BUILTIN_ELEMENT_EDITORS } from '../elements/builtin-editors'
import { createElementEditorRegistry, type ElementEditorRegistry } from '../elements/element-editor'
import { ElementEditorsProvider } from '../elements/element-editors-context'
import type { ElementHandles } from '../elements/element-handles'
import { testElementEditor } from '../elements/element-editor-test-support'
import {
  heldPointer,
  planPointer,
  planProbeElement,
  type Probed,
} from './plan-pointer-test-support'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../elements/roof/roof-tool-test-support'
import { ShellProviders } from '../shell/shell-providers'
import { ToolRail } from '../shell/tool-rail'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { recordingContext } from './draw-plan-test-fixtures'
import { recordSentCommands } from './sent-commands-test-support'
import { PlanView } from './plan-view'
import { screenToWorld } from './viewport'

export const FIRST_ROOF_ID = 'roof-sample'
export const SECOND_ROOF_ID = 'roof-second'
/** The corner of the first roof that the handle of the edge `south` sits on. */
export const SOUTH_CORNER: Point = { x: 0, y: 0 }
/** The handle that the test editor gives no command for. */
export const FIXED_HANDLE_ID = 'north'
const SECOND_ROOF_SHIFT_MM = 20000
/** A floor that no project here has, so a command for it is one the rules of the project refuse. */
const MISSING_FLOOR_ID = 'floor-missing'

/** What the test editor was asked: the stored start of the edge `south` in each gesture's project. */
export interface EditorCalls {
  readonly southStartSeen: Point[]
}

function floorHoldingRoof(project: Project, roofId: string) {
  const floor = project.floors.find((candidate) =>
    candidate.roofs?.some((roof) => roof.id === roofId),
  )
  const roof = floor?.roofs?.find((candidate) => candidate.id === roofId)
  if (floor === undefined || roof === undefined)
    throw new Error(`No roof "${roofId}" in the project`)
  return { floor, roof }
}

/** How the test editor answers: from `refusedFromX` on, it gives a command the project refuses. */
export interface CornerHandleOptions {
  readonly refusedFromX?: number
}

/**
 * Handles of a roof for the tests of the seam, which belong to no real editor: one at the start of
 * each edge, and a drag of one moves that start. The handle `north` gets no command.
 */
export function cornerHandles(
  calls: EditorCalls,
  { refusedFromX = Infinity }: CornerHandleOptions = {},
): ElementHandles {
  return {
    handlesOf: (project, ref) =>
      floorHoldingRoof(project, ref.id).roof.outline.map((edge) => ({
        id: edge.id,
        point: edge.start,
        label: `${edge.id} corner`,
      })),
    moveHandle: ({ project, ref, handleId }, point) => {
      const { floor, roof } = floorHoldingRoof(project, ref.id)
      const south = roof.outline.find((edge) => edge.id === 'south')
      calls.southStartSeen.push({ x: south!.start.x, y: south!.start.y })
      if (handleId === FIXED_HANDLE_ID) return undefined
      const outline = roof.outline.map((edge) =>
        edge.id === handleId ? { ...edge, start: point } : edge,
      )
      const floorId = point.x >= refusedFromX ? MISSING_FLOOR_ID : floor.id
      return setRoofOutline(floorId, roof.id, outline)
    },
  }
}

function secondRoof(): Roof {
  const roof = sampleRoof({}, { id: SECOND_ROOF_ID })
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x + SECOND_ROOF_SHIFT_MM, y: edge.start.y },
    })),
  }
}

function projectWithTwoRoofs(upperFloor: boolean): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const roofs = [sampleRoof({}, { id: FIRST_ROOF_ID }), secondRoof()]
  const ground = { ...createFloor('Ground', { id: GROUND_FLOOR_ID }), roofs }
  project.floors = [ground]
  if (upperFloor) {
    const elevation = ground.defaultCeilingHeight
    project.floors.push(createFloor('Upper', { id: UPPER_FLOOR_ID, elevation }))
  }
  return project
}

/** The dots that the last paint of the plan put on the canvas, in whole plan millimeters. */
function lastPaintedDots(recorder: ReturnType<typeof recordingContext>, probed: Probed): Point[] {
  const viewport = probed.viewport?.viewport
  if (viewport === undefined) throw new Error('expected a viewport for the plan')
  const afterTheLastClear = recorder.ops.slice(recorder.ops.lastIndexOf('clearRect') + 1)
  const arcCount = afterTheLastClear.filter((op) => op === 'arc').length
  return recorder.arcs.slice(recorder.arcs.length - arcCount).map((arc) => {
    const world = screenToWorld({ x: arc.x, y: arc.y }, viewport)
    return { x: Math.round(world.x) + 0, y: Math.round(world.y) + 0 }
  })
}

interface PlanParts {
  readonly registry: ElementEditorRegistry
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly activeFloor: ActiveFloorStore
  readonly probed: Probed
  readonly beside: ReactNode
}

function renderPlan(parts: PlanParts): void {
  const { registry, session, selection, activeFloor, probed, beside } = parts
  render(
    <ElementEditorsProvider value={registry}>
      <NotificationProvider>
        <ThemeProvider>
          <EditorSessionProvider session={session}>
            <SelectionProvider store={selection}>
              <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
                <ActiveFloorProvider store={activeFloor}>
                  <ActiveToolProvider>
                    <EditLayerProvider>
                      <ShellProviders>
                        {planProbeElement(probed)}
                        <ToolRail />
                        <PlanView />
                        {beside}
                      </ShellProviders>
                    </EditLayerProvider>
                  </ActiveToolProvider>
                </ActiveFloorProvider>
              </SurfaceSelectionProvider>
            </SelectionProvider>
          </EditorSessionProvider>
        </ThemeProvider>
      </NotificationProvider>
    </ElementEditorsProvider>,
  )
}

/** The built-in element editors, with the roof's handles those of the test editor. */
function registryWithTestHandles(
  calls: EditorCalls,
  options: CornerHandleOptions,
): ElementEditorRegistry {
  const roofEditor = BUILTIN_ELEMENT_EDITORS.editor(ROOF_KIND_ID)
  return createElementEditorRegistry([
    ...BUILTIN_ELEMENT_EDITORS.editors.filter((editor) => editor.kind !== ROOF_KIND_ID),
    testElementEditor({
      ...roofEditor,
      kind: ROOF_KIND_ID,
      handles: cornerHandles(calls, options),
    }),
  ])
}

/**
 * The plan and the tool rail over a floor with two roofs, whose element editor is the test editor of
 * `cornerHandles` in place of the built-in one, and the first roof selected. The plan paints on a
 * recording canvas, and snapping is off, so a pointer move reaches the editor at the point it names.
 * `upperFloor` adds an empty floor above, for a test that changes the active floor, and
 * `refusedFromX` makes the test editor give a command that the project refuses from that x on.
 * `beside` is drawn beside the plan inside the shell providers, for a probe of their state.
 */
export function mountRoofsWithTestHandles({
  upperFloor = false,
  beside,
  ...handleOptions
}: { upperFloor?: boolean; beside?: ReactNode } & CornerHandleOptions = {}) {
  const recorder = recordingContext()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(recorder.ctx as never)
  const calls: EditorCalls = { southStartSeen: [] }
  const registry = registryWithTestHandles(calls, handleOptions)
  const session = createEditorSession(projectWithTwoRoofs(upperFloor))
  const sent = recordSentCommands(session)
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(GROUND_FLOOR_ID)
  const probed: Probed = {}
  renderPlan({ registry, session, selection, activeFloor, probed, beside })
  const pointer = planPointer(probed, activeFloor)
  pointer.turnSnappingOff()
  const held = heldPointer(probed)
  act(() => selection.setSelection([{ kind: ROOF_KIND_ID, id: FIRST_ROOF_ID }]))
  const roofOutline = (roofId = FIRST_ROOF_ID) =>
    floorHoldingRoof(session.getProject(), roofId).roof.outline.map((edge) => ({
      id: edge.id,
      start: { x: Math.round(edge.start.x) + 0, y: Math.round(edge.start.y) + 0 },
    }))
  return {
    session,
    selection,
    calls,
    ...pointer,
    ...held,
    /** The commands dispatched since the mount, in order. */
    dispatched: sent.commands,
    /** The types of those commands. */
    dispatchedTypes: sent.types,
    /** The start of every edge of a roof as the session stores it, in whole millimeters. */
    roofOutline,
    /** The dots of the last paint of the plan, in whole plan millimeters. */
    paintedDots: () => lastPaintedDots(recorder, probed),
    /** Selects the elements by roof id, as a click on each would. */
    select: (...roofIds: string[]) =>
      act(() => selection.setSelection(roofIds.map((id) => ({ kind: ROOF_KIND_ID, id })))),
    /** Chooses a tool in the tools panel. */
    chooseTool: (name: string) => userEvent.click(screen.getByRole('radio', { name })),
  }
}
