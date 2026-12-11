import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import type { ReactElement } from 'react'
import { ShellProviders } from './shell-providers'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  SelectionProvider,
  SettingsProvider,
  createActiveFloorStore,
  createSelectionStore,
  useEnvironmentSession,
} from '../../bridge'
import { createSettingsService } from '../../session'
import { createEditorSession, InMemorySettingsPort } from '../../session/testing'
import {
  DEFAULT_ENVIRONMENT_STATE,
  createEmptyProject,
  createFloor,
  type ViewStyle,
} from '../../core'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import { ThemeProvider } from '../design-system'
import { OPEN_IN_DRAFTING_SETTING } from '../environment/open-in-drafting-setting'
import { NotificationProvider } from '../design-system/notifications/use-notifications'

afterEach(cleanup)

type Session = ReturnType<typeof createEditorSession>

const FLOOR_ID = 'ground'

function sessionWithOneFloor(): Session {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return createEditorSession(project)
}

/** A settings port that holds the open in drafting setting as `stored`, or nothing for `undefined`. */
function portHolding(stored: boolean | undefined): InMemorySettingsPort {
  const port = new InMemorySettingsPort()
  if (stored !== undefined) {
    port.write(OPEN_IN_DRAFTING_SETTING.name, stored)
  }
  return port
}

/** Reports the style the shell's environment session holds to the caller instead of rendering it. */
function StyleProbe({ onStyle }: { onStyle: (style: ViewStyle) => void }) {
  onStyle(useEnvironmentSession().environment.style)
  return null
}

function shellOpenedWith(
  session: Session,
  port: InMemorySettingsPort,
  onStyle: (style: ViewStyle) => void,
): ReactElement {
  return (
    <SettingsProvider service={createSettingsService(port)}>
      <NotificationProvider>
        <ThemeProvider>
          <EditorSessionProvider session={session}>
            <SelectionProvider store={createSelectionStore()}>
              <ActiveFloorProvider store={createActiveFloorStore(FLOOR_ID)}>
                <ActiveToolProvider>
                  <EditLayerProvider>
                    <ShellProviders>
                      <StyleProbe onStyle={onStyle} />
                    </ShellProviders>
                  </EditLayerProvider>
                </ActiveToolProvider>
              </ActiveFloorProvider>
            </SelectionProvider>
          </EditorSessionProvider>
        </ThemeProvider>
      </NotificationProvider>
    </SettingsProvider>
  )
}

describe('ShellProviders opening style', () => {
  it('opens the environment in drafting when the device setting asks for it', () => {
    let style: ViewStyle | undefined

    render(shellOpenedWith(sessionWithOneFloor(), portHolding(true), (value) => (style = value)))

    expect(style).toBe('drafting')
  })

  it('opens the environment in the default style when the device setting is unset', () => {
    let style: ViewStyle | undefined

    render(
      shellOpenedWith(sessionWithOneFloor(), portHolding(undefined), (value) => (style = value)),
    )

    expect(style).toBe(DEFAULT_ENVIRONMENT_STATE.style)
  })

  it('writes nothing about the style to the project when it opens in drafting', () => {
    const session = sessionWithOneFloor()
    const before = structuredClone(session.getProject())

    render(shellOpenedWith(session, portHolding(true), () => undefined))

    expect(session.getProject()).toEqual(before)
  })
})
