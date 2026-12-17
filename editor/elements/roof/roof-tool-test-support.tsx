import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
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
import { ShellProviders } from '../../shell/shell-providers'
import { ToolRail } from '../../shell/tool-rail'
import { ActiveToolProvider } from '../../tools/active-tool-provider'
import { EditLayerProvider } from '../../tools/edit-layer-provider'

export const GROUND_FLOOR_ID = 'ground'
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

function wallsAround(corners: readonly Point[], closed = true): Wall[] {
  const count = closed ? corners.length : corners.length - 1
  return Array.from({ length: count }, (_, index) =>
    createWall(corners[index]!, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

/** The invented story: four walls on the center lines of a rectangle 8000 by 6000 mm. */
export function rectangleWalls(): Wall[] {
  return wallsAround([
    { x: 0, y: 0 },
    { x: EAST_MM, y: 0 },
    { x: EAST_MM, y: NORTH_MM },
    { x: 0, y: NORTH_MM },
  ])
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

function victorianProject(walls: Wall[]): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID, walls })]
  return project
}

export interface MountRoofToolOptions {
  readonly walls?: Wall[]
  /** The active floor, or `null` for none. The ground floor when absent. */
  readonly activeFloorId?: string | null
}

/** The tool rail and the plan over a one-story project, with the Roof tool not yet armed. */
export function mountRoofTool({
  walls = rectangleWalls(),
  activeFloorId = GROUND_FLOOR_ID,
}: MountRoofToolOptions = {}) {
  const session = createEditorSession(victorianProject(walls))
  const selection = createSelectionStore()
  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={createActiveFloorStore(activeFloorId)}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <ShellProviders>
                    <ToolRail />
                    <PlanView />
                  </ShellProviders>
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
  return {
    session,
    selection,
    roofs: (): readonly Roof[] =>
      session.getProject().floors.find((floor) => floor.id === GROUND_FLOOR_ID)?.roofs ?? [],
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
