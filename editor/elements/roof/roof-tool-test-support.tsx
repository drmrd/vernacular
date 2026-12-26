import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode, type ReactElement } from 'react'
import {
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
  type ActiveFloorStore,
  type EditorSession,
  type SelectionStore,
} from '../../../bridge'
import {
  createEmptyProject,
  createFloor,
  createWall,
  type Point,
  type Project,
  type Roof,
  type Wall,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { ThemeProvider } from '../../design-system'
import { NotificationProvider } from '../../design-system/notifications/use-notifications'
import { PlanView } from '../../plan/plan-view'
import { Inspector } from '../../shell/inspector'
import { ShellProviders } from '../../shell/shell-providers'
import { ToolRail } from '../../shell/tool-rail'
import { ViewToggles } from '../../shell/view-toggles'
import type { ViewMode } from '../../viewport/view-mode'
import { ActiveToolProvider } from '../../tools/active-tool-provider'
import { EditLayerProvider } from '../../tools/edit-layer-provider'
import {
  heldPointer,
  planPointer,
  planProbeElement,
  type Probed,
} from './roof-tool-plan-test-support'
import { recordSentCommands } from '../../plan/sent-commands-test-support'

export const GROUND_FLOOR_ID = 'ground'
export const UPPER_FLOOR_ID = 'upper'
export const WALL_THICKNESS_MM = 200
export const EAST_MM = 8000
export const NORTH_MM = 6000
const WING_EAST_MM = 4000
const MIDDLE_NORTH_MM = 3000
const BAY_DEPTH_MM = 1000
const BAY_WEST_MM = 3000
const BAY_EAST_MM = 7000
const BAY_INNER_WEST_MM = 4000
const BAY_INNER_EAST_MM = 6000
const HALF_TURN_DEGREES = 180

/** Walls of `WALL_THICKNESS_MM` from each corner to the next, back to the first when `closed`. */
export function wallsAround(corners: readonly Point[], closed = true): Wall[] {
  const count = closed ? corners.length : corners.length - 1
  return Array.from({ length: count }, (_, index) =>
    createWall(corners[index]!, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

const RECTANGLE_CORNERS: readonly Point[] = [
  { x: 0, y: 0 },
  { x: EAST_MM, y: 0 },
  { x: EAST_MM, y: NORTH_MM },
  { x: 0, y: NORTH_MM },
]

/** The invented story: four walls on the center lines of a rectangle 8000 by 6000 mm. */
export function rectangleWalls(): Wall[] {
  return wallsAround(RECTANGLE_CORNERS)
}

/** `point` turned counterclockwise about the plan origin. */
export function turned(point: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / HALF_TURN_DEGREES
  return {
    x: point.x * Math.cos(angle) - point.y * Math.sin(angle),
    y: point.x * Math.sin(angle) + point.y * Math.cos(angle),
  }
}

/** The invented story turned about the plan origin, so no wall runs along a plan axis. */
export function turnedRectangleWalls(degrees: number): Wall[] {
  return wallsAround(RECTANGLE_CORNERS.map((corner) => turned(corner, degrees)))
}

/** An invented L-shaped story: the rectangle without its north-east quarter. */
export function lShapedWalls(): Wall[] {
  return wallsAround([
    { x: 0, y: 0 },
    { x: EAST_MM, y: 0 },
    { x: EAST_MM, y: MIDDLE_NORTH_MM },
    { x: WING_EAST_MM, y: MIDDLE_NORTH_MM },
    { x: WING_EAST_MM, y: NORTH_MM },
    { x: 0, y: NORTH_MM },
  ])
}

/** The rectangle with a canted bay on its south side, which no hip body covers. */
export function cantedBayWalls(): Wall[] {
  return wallsAround([
    { x: 0, y: 0 },
    { x: BAY_WEST_MM, y: 0 },
    { x: BAY_INNER_WEST_MM, y: -BAY_DEPTH_MM },
    { x: BAY_INNER_EAST_MM, y: -BAY_DEPTH_MM },
    { x: BAY_EAST_MM, y: 0 },
    { x: EAST_MM, y: 0 },
    { x: EAST_MM, y: NORTH_MM },
    { x: 0, y: NORTH_MM },
  ])
}

/** Three walls of the rectangle that close no room. */
export function openWalls(): Wall[] {
  return wallsAround(
    [
      { x: 0, y: 0 },
      { x: EAST_MM, y: 0 },
      { x: EAST_MM, y: NORTH_MM },
      { x: 0, y: NORTH_MM },
    ],
    false,
  )
}

function victorianProject(walls: Wall[], withUpperFloor: boolean): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const ground = createFloor('Ground', { id: GROUND_FLOOR_ID, walls })
  project.floors = [ground]
  if (withUpperFloor) {
    const elevation = ground.defaultCeilingHeight
    project.floors.push(createFloor('Upper', { id: UPPER_FLOOR_ID, elevation }))
  }
  return project
}

export interface MountRoofToolOptions {
  /** The session starts from this project; `walls` and `upperFloor` are then ignored. */
  readonly project?: Project
  readonly walls?: Wall[]
  /** The active floor, or `null` for none. The ground floor when absent. */
  readonly activeFloorId?: string | null
  /** Adds an empty floor above the ground floor, for a test that changes the active floor. */
  readonly upperFloor?: boolean
  /** Renders under `<StrictMode>`, as the app does, so mount effects run twice. */
  readonly strictMode?: boolean
  /** Mounts the inspector beside the plan, for a test that selects an element. */
  readonly withInspector?: boolean
}

function shellOver(
  session: EditorSession,
  stores: {
    selection: SelectionStore
    activeFloor: ActiveFloorStore
    withInspector: boolean
  },
  probed: Probed,
): ReactElement {
  return (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={stores.selection}>
            <ActiveFloorProvider store={stores.activeFloor}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <ShellProviders>
                    {planProbeElement(probed)}
                    <ViewToggles />
                    <ToolRail />
                    <PlanView />
                    {stores.withInspector ? <Inspector /> : null}
                  </ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
}

/** The tool rail and the plan over a one-story project, with the Roof tool not yet armed. */
export function mountRoofTool({
  project,
  walls = rectangleWalls(),
  activeFloorId = GROUND_FLOOR_ID,
  upperFloor = false,
  strictMode = false,
  withInspector = false,
}: MountRoofToolOptions = {}) {
  const session = createEditorSession(project ?? victorianProject(walls, upperFloor))
  const sent = recordSentCommands(session)
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(activeFloorId)
  const probed: Probed = {}
  const shell = shellOver(session, { selection, activeFloor, withInspector }, probed)
  render(strictMode ? <StrictMode>{shell}</StrictMode> : shell)
  const roofsOn = (floorId: string): readonly Roof[] =>
    session.getProject().floors.find((floor) => floor.id === floorId)?.roofs ?? []
  return {
    session,
    selection,
    roofs: (): readonly Roof[] => roofsOn(GROUND_FLOOR_ID),
    /** The roofs of one floor, in the order the floor holds them. */
    roofsOn,
    /** Switches the shell to the plan-only, split, or 3D-only view. */
    setViewMode: (mode: ViewMode): void => act(() => probed.view!.setMode(mode)),
    /** Puts the 3D camera of the scene session in orbit or walk mode. */
    setCameraMode: (mode: 'orbit' | 'walk'): void =>
      act(() => probed.scene!.updateSceneSession({ cameraMode: mode })),
    /** The commands the plan dispatched, in order. */
    dispatched: sent.commands,
    ...planPointer(probed, activeFloor),
    ...heldPointer(probed),
  }
}

/** Chooses the Roof tool through its chip, the way a user arms it. */
export async function armRoofTool(): Promise<void> {
  await userEvent.click(screen.getByRole('radio', { name: 'Roof' }))
}

export function coverStoryButton(): HTMLElement | null {
  return screen.queryByRole('button', { name: 'Cover this story' })
}

export async function coverStory(): Promise<void> {
  await userEvent.click(screen.getByRole('button', { name: 'Cover this story' }))
}

/** The refusal sentence shown over the plan, or `null` when there is none. */
export function planNotice(): string | null {
  return document.querySelector('.plan-overlay__refusal')?.textContent ?? null
}
