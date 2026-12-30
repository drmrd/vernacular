import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup, act } from '@testing-library/react'
import { ToolRail } from './tool-rail'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { BUILTIN_TOOLS } from '../tools/builtin-tools'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import { OpeningToolProvider } from '../plan/opening-tool-context'
import { EditLayerProvider } from '../tools/edit-layer-provider'
import {
  ActiveFloorProvider,
  EditorSessionProvider,
  EnvironmentSessionProvider,
  SelectionProvider,
  createActiveFloorStore,
  createEnvironmentSessionStore,
  createSelectionStore,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import { UNSET_PERIOD, createEmptyProject, setProjectPeriod, type PeriodId } from '../../core'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'

function renderRail(period: PeriodId) {
  const session = createEditorSession(
    createEmptyProject({ name: 'Test', units: 'imperial', period, appVersion: '0.0.0' }),
  )
  const rendered = render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={createSelectionStore()}>
            <ActiveFloorProvider store={createActiveFloorStore(null)}>
              <EnvironmentSessionProvider store={createEnvironmentSessionStore()}>
                <ToolRegistryProvider registry={BUILTIN_TOOLS}>
                  <ActiveToolProvider>
                    <OpeningToolProvider>
                      <EditLayerProvider>
                        <ToolRail />
                      </EditLayerProvider>
                    </OpeningToolProvider>
                  </ActiveToolProvider>
                </ToolRegistryProvider>
              </EnvironmentSessionProvider>
            </ActiveFloorProvider>
          </SelectionProvider>
        </EditorSessionProvider>
      </ThemeProvider>
    </NotificationProvider>,
  )
  const subtitle = () => rendered.container.querySelector('.project-identity__period')
  return { session, subtitle }
}

describe('ToolRail period subtitle', () => {
  afterEach(cleanup)

  it.each([UNSET_PERIOD, 'constructor', 'modern'])(
    'shows no subtitle under the project name for the period "%s"',
    (period) => {
      const { subtitle } = renderRail(period)

      expect(subtitle()).toBeNull()
    },
  )

  it('names no period anywhere while the period is not set', () => {
    renderRail(UNSET_PERIOD)

    expect(screen.queryByText(/^(not set|unknown)/i)).toBeNull()
  })

  it('follows the project period through a change and its undo', () => {
    const { session, subtitle } = renderRail('victorian')
    expect(subtitle()).toHaveTextContent('Victorian, c. 1837-1901')

    act(() => {
      session.dispatch(setProjectPeriod('edwardian'))
    })
    expect(subtitle()).toHaveTextContent('Edwardian, c. 1901-1918')

    act(() => session.undo())
    expect(subtitle()).toHaveTextContent('Victorian, c. 1837-1901')
  })
})
