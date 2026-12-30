import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement, ReactNode } from 'react'
import {
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  createSurfaceSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
  SurfaceSelectionProvider,
  type ActiveFloorStore,
  type EditorSession,
  type ScenePlacementStore,
  type SelectionStore,
} from '../../../bridge'
import {
  addPorch,
  createEmptyProject,
  createFloor,
  PORCH_KIND_ID,
  porchPlacement,
  withNewPorchSteps,
  type Bay,
  type Point,
  type Porch,
  type PorchSteps,
  type Project,
  type UnitSystem,
  type Wall,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { ThemeProvider } from '../../design-system'
import { AppFrame } from '../../design-system/app-frame'
import { NotificationProvider } from '../../design-system/notifications/use-notifications'
import { PlanView } from '../../plan/plan-view'
import { screenToWorld } from '../../plan/viewport'
import { Inspector } from '../../shell/inspector'
import { ScenePane } from '../../shell/scene-pane'
import { ShellProviders } from '../../shell/shell-providers'
import { ToolRail } from '../../shell/tool-rail'
import { ViewModeViewport } from '../../viewport/view-mode-viewport'
import { VIEW_MODE_LABELS } from '../../viewport/view-mode-labels'
import type { ViewMode } from '../../viewport/view-mode'
import { ActiveToolProvider } from '../../tools/active-tool-provider'
import { ActiveToolStatus } from '../../tools/active-tool-status-test-support'
import { EditLayerProvider } from '../../tools/edit-layer-provider'
import {
  heldPointer,
  planPointer,
  planProbeElement,
  type Probed,
} from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, rectangleWalls, UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import { withOneFlight } from './porch-one-flight-test-support'
import { EAST_OUT, WEST_ON_FACE } from './porch-tool-test-support'
import { recordSentCommands } from '../../plan/sent-commands-test-support'

/** The corners of the porch that stands against the front wall of the invented story. */
const FRONT_PORCH_CORNERS: readonly Point[] = [
  WEST_ON_FACE,
  { x: EAST_OUT.x, y: WEST_ON_FACE.y },
  EAST_OUT,
  { x: WEST_ON_FACE.x, y: EAST_OUT.y },
]

/** The porch the Porch tool places for the corners, against the front wall of the invented story. */
export function porchAgainstTheFrontWall(corners: readonly Point[]): Porch {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID, walls: rectangleWalls() })]
  const placement = porchPlacement(project, GROUND_FLOOR_ID, corners)
  if (!('porch' in placement)) throw new Error(`The porch was refused: ${placement.refusal}`)
  return placement.porch
}

/**
 * The porch the Porch tool places against the front wall, with three open sides, after one flight
 * is added on the side opposite the wall.
 */
export function frontPorch(): Porch {
  return withOneFlight(porchAgainstTheFrontWall(FRONT_PORCH_CORNERS))
}

/** The two flights that fill the west side of `porch`, a front porch, which runs 2400 mm along x = 1000. */
export function westSideFlights(porch: Porch): [PorchSteps, PorchSteps] {
  const west = porch.outline.findIndex((edge, index) => {
    const end = porch.outline[(index + 1) % porch.outline.length]!.start
    return Math.round(edge.start.x) === WEST_ON_FACE.x && Math.round(end.x) === WEST_ON_FACE.x
  })
  const edgeId = porch.outline[west]!.id
  const firstFlightCenter = 600
  const secondFlightCenter = 1800
  const noRoomPosition = 1200
  const flights: PorchSteps[] = []
  let filled = porch
  for (const position of [firstFlightCenter, secondFlightCenter]) {
    const steps = withNewPorchSteps(filled, { edgeId, position })
    if (steps === undefined) throw new Error('The west side of the front porch has no room')
    const added = steps.find((flight) => !filled.steps.some(({ id }) => id === flight.id))
    if (added === undefined) throw new Error('No new flight came out for the west side')
    flights.push(added)
    filled = { ...filled, steps }
  }
  if (withNewPorchSteps(filled, { edgeId, position: noRoomPosition }) !== undefined) {
    throw new Error('The west side of the front porch still has room')
  }
  return [flights[0]!, flights[1]!]
}

/** The front porch with both flights that fill its west side, so that side has no room for one more. */
export function frontPorchWithItsWestSideFull(): Porch {
  const porch = frontPorch()
  return { ...porch, steps: [...porch.steps, ...westSideFlights(porch)] }
}

interface ProjectHeld {
  readonly upperFloor: boolean
  readonly porchFloorId: string
  readonly walls: Wall[]
  readonly bays: Bay[]
  readonly units: UnitSystem
}

function projectHolding(
  porch: Porch | undefined,
  { upperFloor, porchFloorId, walls, bays, units }: ProjectHeld,
): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units,
    appVersion: '0.0.0',
  })
  const ground = {
    ...createFloor('Ground', { id: GROUND_FLOOR_ID, walls }),
    ...(bays.length === 0 ? {} : { bays }),
  }
  project.floors = [ground]
  if (upperFloor || porchFloorId === UPPER_FLOOR_ID) {
    const elevation = ground.defaultCeilingHeight
    project.floors.push(createFloor('Upper', { id: UPPER_FLOOR_ID, elevation }))
  }
  if (porch !== undefined) {
    project.floors = project.floors.map((floor) =>
      floor.id === porchFloorId ? { ...floor, porches: [porch] } : floor,
    )
  }
  return project
}

/** A segment of the plan, as the plan marks one. */
export type Side = readonly [Point, Point]

const wholeMillimeters = (point: Point): Point => ({
  x: Math.round(point.x) + 0,
  y: Math.round(point.y) + 0,
})
const westToEast = (a: Point, b: Point): number => a.x - b.x || a.y - b.y

/**
 * The segments in whole millimeters, each with its ends ordered west to east and south to north and
 * the list ordered the same way by first end, so two lists compare whichever way round the
 * segments run and in whatever order they come.
 */
export function normalizedSides(segments: readonly Side[]): Side[] {
  return segments
    .map(([from, to]): Side => {
      const ends = [wholeMillimeters(from), wholeMillimeters(to)].sort(westToEast)
      return [ends[0]!, ends[1]!]
    })
    .sort(([a1, a2], [b1, b2]) => westToEast(a1, b1) || westToEast(a2, b2))
}

interface Stores {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly activeFloor: ActiveFloorStore
}

/** The rail, the inspector, and the viewport, in a frame whose inspector pane can collapse or not. */
function panels(collapsibleInspector: boolean, scenePane: boolean): ReactElement {
  const preview = scenePane ? <ScenePane /> : <div />
  const viewport = <ViewModeViewport plan={<PlanView />} preview={preview} />
  if (!collapsibleInspector) {
    return (
      <>
        <ToolRail />
        <Inspector />
        {viewport}
      </>
    )
  }
  return (
    <AppFrame
      header={null}
      railLabel="Tool rail"
      rail={<ToolRail />}
      mainLabel="Viewport"
      main={viewport}
      inspectorLabel="Inspector"
      inspector={<Inspector />}
    />
  )
}

function shellOver(
  { session, selection, activeFloor }: Stores,
  probed: Probed,
  options: Pick<MountSelectedPorchOptions, 'collapsibleInspector' | 'scenePane'>,
): ReactElement {
  return (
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
                      {panels(options.collapsibleInspector === true, options.scenePane === true)}
                      <ActiveToolStatus />
                    </ShellProviders>
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ActiveFloorProvider>
            </SurfaceSelectionProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
}

/** The segments the plan marks right now, normalized as `normalizedSides` does. */
function markedSidesOf(probed: Probed): Side[] {
  const viewport = probed.viewport?.viewport
  if (viewport === undefined) throw new Error('expected a viewport for the plan')
  const end = (line: Element, x: string, y: string): Point =>
    screenToWorld({ x: Number(line.getAttribute(x)), y: Number(line.getAttribute(y)) }, viewport)
  return normalizedSides(
    screen
      .queryAllByTestId('plan-tool-mark')
      .map((line): Side => [end(line, 'x1', 'y1'), end(line, 'x2', 'y2')]),
  )
}

export interface MountSelectedPorchOptions {
  /** Adds an empty floor above the ground floor, for a test that changes the active floor. */
  readonly upperFloor?: boolean
  /**
   * The floor the porch stands on, which is the active one, by default the ground floor. The id of
   * the upper floor adds that floor too.
   */
  readonly porchFloorId?: typeof GROUND_FLOOR_ID | typeof UPPER_FLOOR_ID
  /** The porch comes in by an `addPorch` command, so one undo takes it away again. */
  readonly addedByCommand?: boolean
  /** The inspector sits in a pane of the app frame that unmounts its children when it collapses. */
  readonly collapsibleInspector?: boolean
  /**
   * The 3D pane of the application takes the place of the empty stand-in, so its tool status and
   * notice can be read. The test file stubs the renderer with `withStubbedSceneCanvas`.
   */
  readonly scenePane?: boolean
  /** The walls of the ground floor, by default those of the invented rectangular story. */
  readonly walls?: Wall[]
  /** The bay windows of the ground floor, by default none. */
  readonly bays?: Bay[]
  /** The units of the project, by default metric. */
  readonly units?: UnitSystem
  /** Goes around the whole shell, as a provider of the application does; by default none. */
  readonly wrapper?: (props: { readonly children: ReactNode }) => ReactNode
}

/**
 * A session over the invented story that holds `porch` on the floor the options name, with the id
 * of that floor.
 */
function sessionHolding(
  porch: Porch,
  {
    upperFloor = false,
    porchFloorId = GROUND_FLOOR_ID,
    addedByCommand = false,
    walls = rectangleWalls(),
    bays = [],
    units = 'metric',
  }: MountSelectedPorchOptions,
) {
  const held = { upperFloor, porchFloorId, walls, bays, units }
  const session = createEditorSession(projectHolding(addedByCommand ? undefined : porch, held))
  if (addedByCommand) session.dispatch(addPorch(porchFloorId, porch))
  return { session, porchFloorId }
}

/**
 * The tool rail, the inspector, the plan under its view toggle, and the active tool's name over the invented story,
 * holding `porch` on the ground floor, or on the upper one, with that porch selected.
 */
export function mountSelectedPorch(
  porch: Porch = frontPorch(),
  options: MountSelectedPorchOptions = {},
) {
  const { session, porchFloorId } = sessionHolding(porch, options)
  const sent = recordSentCommands(session)
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(porchFloorId)
  const probed: Probed = {}
  const { wrapper } = options
  const shell = shellOver({ session, selection, activeFloor }, probed, options)
  render(shell, wrapper === undefined ? {} : { wrapper })
  act(() => selection.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }]))
  return {
    session,
    selection,
    porch,
    porchFloorId,
    /** The commands dispatched since the mount, in order. */
    dispatched: sent.commands,
    /** The floor the plan shows. */
    activeFloorId: (): string | null => activeFloor.getActiveFloorId(),
    /** Calls `listener` each time another floor becomes the active one. */
    onFloorChange: (listener: () => void) => activeFloor.subscribe(listener),
    /** The porch as the session stores it. */
    storedPorch: (): Porch | undefined =>
      session.getProject().floors.find((floor) => floor.id === porchFloorId)?.porches?.[0],
    /** The segments the plan marks right now, normalized as `normalizedSides` does. */
    markedSides: () => markedSidesOf(probed),
    /** The store the 3D pane reads its placement from, which the shell makes. */
    scenePlacement: (): ScenePlacementStore => {
      if (probed.scenePlacement == null) throw new Error('the shell holds no placement store')
      return probed.scenePlacement
    },
    ...planPointer(probed, activeFloor),
    ...heldPointer(probed),
  }
}

/** The name the status bar shows for the active tool. */
export function activeToolName(): string {
  return screen.getByLabelText('Active tool').textContent ?? ''
}

export function addStepsButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Add steps' })
}

/** A click of the pointer on "Add steps", which the browser reports with a click count of one. */
export async function clickAddSteps(): Promise<void> {
  await userEvent.click(addStepsButton())
}

/** Chooses a view mode with the toggle above the viewport, as a pointer does. */
export async function switchToView(mode: ViewMode): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: VIEW_MODE_LABELS[mode] }))
}
