import type { ReactElement, ReactNode } from 'react'
import { ShellProviders } from './shell-providers'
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
import { createEmptyProject, createFloor, type Project } from '../../core'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'
import { SnapProbe } from './shell-snap-probe-test-support'

/** Shared set-up of the tests of the snap preferences of the shell. */

/** The name that the snap preferences are kept under in the settings. */
export const SETTING_NAME = 'snapPreferences'

export const FLOOR_ID = 'ground'

function projectWithOneFloor(): Project {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return project
}

/**
 * The editor's providers around the shell providers, as the application stacks them. With a
 * settings service, the settings provider wraps the stack too.
 */
export function shellProvidersAround(
  session: ReturnType<typeof createEditorSession>,
  children: ReactNode,
  settingsService?: SettingsService,
): ReactElement {
  const stack = (
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={createSelectionStore()}>
            <ActiveFloorProvider store={createActiveFloorStore(FLOOR_ID)}>
              <ActiveToolProvider>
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
  return settingsService === undefined ? (
    stack
  ) : (
    <SettingsProvider service={settingsService}>{stack}</SettingsProvider>
  )
}

/** The shell stack with the snap probe inside. */
export function shellWithProbe(): ReactNode {
  return shellProvidersAround(createEditorSession(projectWithOneFloor()), <SnapProbe />)
}
