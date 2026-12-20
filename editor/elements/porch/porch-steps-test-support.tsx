import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactElement } from 'react'
import { vi } from 'vitest'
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
  type SelectionStore,
} from '../../../bridge'
import {
  createEmptyProject,
  createFloor,
  PORCH_KIND_ID,
  porchPlacement,
  withNewPorchSteps,
  type Point,
  type Porch,
  type Project,
} from '../../../core'
import { createEditorSession } from '../../../session/testing'
import { ThemeProvider } from '../../design-system'
import { NotificationProvider } from '../../design-system/notifications/use-notifications'
import { PlanView } from '../../plan/plan-view'
import { Inspector } from '../../shell/inspector'
import { ShellProviders } from '../../shell/shell-providers'
import { ToolRail } from '../../shell/tool-rail'
import { ActiveToolProvider } from '../../tools/active-tool-provider'
import { ActiveToolStatus } from '../../tools/active-tool-status-test-support'
import { EditLayerProvider } from '../../tools/edit-layer-provider'
import { planPointer, planProbeElement, type Probed } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, rectangleWalls } from '../roof/roof-tool-test-support'
import { EAST_OUT, WEST_ON_FACE } from './porch-tool-test-support'

/** The corners of the porch that stands against the front wall of the invented story. */
const FRONT_PORCH_CORNERS: readonly Point[] = [
  WEST_ON_FACE,
  { x: EAST_OUT.x, y: WEST_ON_FACE.y },
  EAST_OUT,
  { x: WEST_ON_FACE.x, y: EAST_OUT.y },
]

/** The porch the Porch tool places against the front wall: one flight, three open sides. */
export function frontPorch(): Porch {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID, walls: rectangleWalls() })]
  const placement = porchPlacement(project, GROUND_FLOOR_ID, FRONT_PORCH_CORNERS)
  if (!('porch' in placement)) throw new Error(`The front porch was refused: ${placement.refusal}`)
  return placement.porch
}

/** The front porch with a flight on every open side, so it has no room for one more. */
export function frontPorchWithEveryOpenSideTaken(): Porch {
  let porch = frontPorch()
  for (let next = withNewPorchSteps(porch); next !== undefined; next = withNewPorchSteps(porch)) {
    porch = { ...porch, steps: next }
  }
  return porch
}

function projectHolding(porch: Porch): Project {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [
    {
      ...createFloor('Ground', { id: GROUND_FLOOR_ID, walls: rectangleWalls() }),
      porches: [porch],
    },
  ]
  return project
}

interface Stores {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly activeFloor: ActiveFloorStore
}

function shellOver({ session, selection, activeFloor }: Stores, probed: Probed): ReactElement {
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
                      <ToolRail />
                      <Inspector />
                      <PlanView />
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

/**
 * The tool rail, the inspector, the plan, and the active tool's name over the invented story,
 * holding `porch` on the ground floor with that porch selected.
 */
export function mountSelectedPorch(porch: Porch = frontPorch()) {
  const session = createEditorSession(projectHolding(porch))
  const dispatch = vi.spyOn(session, 'dispatch')
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(GROUND_FLOOR_ID)
  const probed: Probed = {}
  render(shellOver({ session, selection, activeFloor }, probed))
  act(() => selection.setSelection([{ kind: PORCH_KIND_ID, id: porch.id }]))
  return {
    session,
    selection,
    porch,
    /** The commands dispatched since the mount, in order. */
    dispatched: () => dispatch.mock.calls.map(([command]) => command),
    /** The porch as the session stores it. */
    storedPorch: (): Porch | undefined =>
      session.getProject().floors.find((floor) => floor.id === GROUND_FLOOR_ID)?.porches?.[0],
    ...planPointer(probed, activeFloor),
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
