import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
import {
  createEmptyProject,
  createFloor,
  setSiteTimezone,
  SITE_LOCATION_MESSAGE,
  type Project,
} from '../../core'
import { ThemeProvider } from '../design-system'
import { NotificationProvider } from '../design-system/notifications/use-notifications'

afterEach(cleanup)

function projectWithSite(): Project {
  const project = createEmptyProject({
    name: 'Test',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: 'g' })]
  project.site = {
    latLong: { latitude: 42.36, longitude: -71.06 },
    northBearing: Math.PI / 2,
    timezone: 'America/New_York',
  }
  return project
}

function renderSiteOfRail() {
  const session = createEditorSession(projectWithSite())
  const activeFloor = createActiveFloorStore('g')
  render(
    <NotificationProvider>
      <ThemeProvider>
        <EditorSessionProvider session={session}>
          <SelectionProvider store={createSelectionStore()}>
            <ActiveFloorProvider store={activeFloor}>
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
  const site = within(screen.getByRole('region', { name: 'Site' }))
  return { session, site, user: userEvent.setup() }
}

describe('the Site section of the tool rail after a value is applied', () => {
  it.each([
    ['Latitude', '42.36', '40'],
    ['Longitude', '-71.06', '-87.6'],
    ['North bearing (degrees)', '90', '25'],
    ['Timezone', 'America/New_York', 'Europe/Paris'],
  ])(
    'keeps the %s input and its focus at Enter, and shows the value from before after undo',
    async (label, before, typed) => {
      const { session, site, user } = renderSiteOfRail()
      const input = site.getByLabelText(label)

      await user.clear(input)
      await user.type(input, `${typed}{Enter}`)

      expect(site.getByLabelText(label)).toBe(input)
      expect(input).toHaveFocus()
      expect(input).toHaveValue(typed)
      act(() => session.undo())
      expect(input).toHaveValue(before)
    },
  )

  it('keeps a refused latitude and its sentence when the timezone changes elsewhere', async () => {
    const { session, site, user } = renderSiteOfRail()
    await user.clear(site.getByLabelText('Latitude'))
    await user.type(site.getByLabelText('Latitude'), '95{Enter}')

    act(() => {
      session.dispatch(setSiteTimezone('Europe/Paris'))
    })

    expect(site.getByLabelText('Timezone')).toHaveValue('Europe/Paris')
    expect(site.getByLabelText('Latitude')).toHaveValue('95')
    expect(site.getByText(SITE_LOCATION_MESSAGE)).toBeInTheDocument()
  })
})
