// Test-only support: the plan and the inspector side by side, as in the editor, over an invented
// one-wall story.
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi } from 'vitest'
import {
  ActiveFloorProvider,
  createActiveFloorStore,
  createSelectionStore,
  EditorSessionProvider,
  SelectionProvider,
  type ActiveFloorStore,
  type SelectionStore,
} from '../../bridge'
import {
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createWall,
  type Chimney,
  type FurnitureInstance,
  type Opening,
  type Point,
  type Project,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import type { EditorSession } from '../../session'
import { createEditorSession } from '../../session/testing'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { Inspector } from '../shell/inspector'
import { ShellProviders } from '../shell/shell-providers'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { PlanPressChoosers } from './plan-press-choosers-test-support'
import { planPointer, planProbeElement, type Probed } from './plan-pointer-test-support'
import { PlanView } from './plan-view'

export const GROUND = 'ground'
export const WALL_ID = 'south'
const WALL_LENGTH_MM = 8000

export interface Story {
  readonly furniture?: FurnitureInstance[]
  readonly openings?: Opening[]
  readonly chimneys?: Chimney[]
}

export function pieceAt(id: string, name: string, position: Point): FurnitureInstance {
  return createFurnitureInstance({
    id,
    name,
    position,
    assetRef: { scope: 'project', contentHash: 'deadbeef' },
    footprint: { width: 600, depth: 600 },
  })
}

function inventedProject({ furniture = [], openings = [], chimneys }: Story): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    period: 'modern',
    units: 'metric',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: GROUND, walls: [wall] })
  project.floors = [{ ...floor, furniture, openings }]
  if (chimneys !== undefined) project.chimneys = chimneys
  return project
}

interface Stores {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly activeFloor: ActiveFloorStore
}

function editorOver({ session, selection, activeFloor }: Stores, probed: Probed) {
  return (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider initialTool="select">
                <EditLayerProvider>
                  <ShellProviders>
                    {planProbeElement(probed)}
                    <PlanPressChoosers />
                    <PlanView />
                    <Inspector />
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

/** The plan and the inspector under the Select tool, with snapping off and a fixed zoom. */
export function mountPlanWithInspector(story: Story = {}) {
  const session = createEditorSession(inventedProject(story))
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(GROUND)
  const probed: Probed = {}
  // jsdom paints no canvas, and reports each try.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
  render(editorOver({ session, selection, activeFloor }, probed))
  const pointer = planPointer(probed, activeFloor)
  pointer.turnSnappingOff()
  const user = userEvent.setup()
  const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
  const floor = () => session.getProject().floors[0]!
  return {
    ...pointer,
    session,
    user,
    field,
    pieces: () => floor().furniture,
    openings: () => floor().openings,
    walls: () => floor().walls,
    selectedIds: () => [...selection.getSelectedIds()],
    select: (entityId: string) => act(() => selection.select(elementRefOf(entityId))),
    undo: () => act(() => void session.undo()),
    /** Types `text` over the content of a field and leaves the focus there, with no Enter. */
    async retype(label: string, text: string): Promise<void> {
      await user.clear(field(label))
      await user.type(field(label), text)
    },
    armChair(): void {
      pointer.changeTool('place-furniture')
      fireEvent.click(screen.getByRole('button', { name: 'Arm a chair' }))
    },
    armWindow(): void {
      pointer.changeTool('place-opening')
      fireEvent.click(screen.getByRole('button', { name: 'Arm a window' }))
    },
  }
}
