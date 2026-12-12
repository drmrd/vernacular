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
} from '../../bridge'
import type { SettingsService } from '../../session'
import { createEditorSession } from '../../session/testing'
import { createEmptyProject, createFloor } from '../../core'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'

/** Shared set-up of the tests that render the whole editor shell. */

export interface RenderEditorShellOptions {
  readonly props?: Partial<EditorShellProps>
  /** When given, the settings provider wraps the shell. */
  readonly settingsService?: SettingsService
}

/** Renders the shell inside the providers the application stacks around it. */
export function renderEditorShell({ props = {}, settingsService }: RenderEditorShellOptions = {}) {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'g' })]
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
                </EditLayerProvider>
              </ActiveToolProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>
  )
  const { container } = render(
    settingsService === undefined ? (
      stack
    ) : (
      <SettingsProvider service={settingsService}>{stack}</SettingsProvider>
    ),
  )
  return { session, selection, container }
}
