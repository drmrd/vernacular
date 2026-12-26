import type { ReactElement } from 'react'
import { render } from '@testing-library/react'
import { EditorShell, type EditorShellProps } from './editor-shell'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  SettingsProvider,
  createActiveFloorStore,
  createSelectionStore,
  type EditorSession,
} from '../../bridge'
import { AssetRegistryProvider } from '../../bridge/react/asset-registry-context'
import type { SettingsService } from '../../session'
import { createEditorSession, type AssetRegistry } from '../../session/testing'
import { addWall, createEmptyProject, createFloor, elementKey, WALL_KIND_ID } from '../../core'
import { ThemeProvider, ToastRegion } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'

const GROUND_FLOOR_ID = 'g'
const WALL_LENGTH_MM = 1000

/** Shared set-up of the tests that render the whole editor shell. */

export interface RenderEditorShellOptions {
  readonly props?: Partial<EditorShellProps>
  /** When given, the settings provider wraps the shell. */
  readonly settingsService?: SettingsService
  /** When given, the library of the shell lists what this registry holds. */
  readonly registry?: AssetRegistry
}

/** Adds the providers that a test asks for around the shell. */
function withOptionalProviders(
  shell: ReactElement,
  { registry, settingsService }: RenderEditorShellOptions,
): ReactElement {
  const listed =
    registry === undefined ? (
      shell
    ) : (
      <AssetRegistryProvider registry={registry}>{shell}</AssetRegistryProvider>
    )
  return settingsService === undefined ? (
    listed
  ) : (
    <SettingsProvider service={settingsService}>{listed}</SettingsProvider>
  )
}

/** Renders the shell inside the providers the application stacks around it. */
export function renderEditorShell({ props = {}, ...providers }: RenderEditorShellOptions = {}) {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID })]
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(session.getProject().floors[0]?.id ?? null)
  const stack = (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={selection}>
            <ActiveFloorProvider store={activeFloor}>
              <ActiveToolProvider>
                <EditLayerProvider>
                  <EditorShell saveStatus="idle" {...props} />
                  <ToastRegion />
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
  const { container } = render(withOptionalProviders(stack, providers))
  return { session, selection, activeFloor, container }
}

/** Draws one wall on the ground floor through the session and gives its key (`wall:<id>`). */
export function addGroundWall(session: EditorSession): string {
  session.dispatch(addWall(GROUND_FLOOR_ID, { x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }))
  const wall = session.getProject().floors[0]?.walls.at(-1)
  if (wall === undefined) throw new Error('expected the wall to land on the ground floor')
  return elementKey({ kind: WALL_KIND_ID, id: wall.id })
}
