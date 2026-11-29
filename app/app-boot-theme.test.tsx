import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { App } from './app'
import { createTestPorts } from '../session/handle/handle-test-kit'
import { InMemorySettingsPort } from '../storage'
import { DEFAULT_DESIGN_LANGUAGE, THEME_SETTING, type ThemeChoice } from '../editor/design-system'
import {
  mockMatchMedia,
  stubEmptyBrowserStorage,
} from '../editor/design-system/browser-environment-test-support'
import {
  LOADING_TEXT,
  findTheProjectsPage,
  plantFailedProject,
  renderApp,
  resetWindowAddress,
  stubCapableStorage,
} from './app-test-support'
import { findTheFailedOpenDialog } from './failed-open-dialog-test-support'

beforeEach(() => {
  stubEmptyBrowserStorage()
})

afterEach(() => {
  cleanup()
  resetWindowAddress()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** The settings of a browser that stored `choice` as its theme. */
function settingsThatStore(choice: ThemeChoice): InMemorySettingsPort {
  const settings = new InMemorySettingsPort()
  settings.write(THEME_SETTING.name, choice)
  return settings
}

/** The theme and design language that the themed element around `element` shows. */
function themeAround(element: HTMLElement) {
  const wrapper = element.closest('[data-theme]')
  return {
    theme: wrapper?.getAttribute('data-theme'),
    designLanguage: wrapper?.getAttribute('data-design-language'),
  }
}

/** Renders the application on ports that never resolve, so that the loading view stays. */
async function showTheLoadingView(settings: InMemorySettingsPort): Promise<HTMLElement> {
  stubCapableStorage()
  render(<App resolvePorts={() => new Promise<never>(() => undefined)} settings={settings} />)
  // Lets the storage probe of the application finish before the assertions.
  await act(async () => {})
  return screen.getByText(LOADING_TEXT)
}

describe('The loading view of the application', () => {
  it.each([
    { stored: 'dark', systemPrefersDark: false },
    { stored: 'light', systemPrefersDark: true },
  ] as const)(
    'shows the stored $stored theme against the opposite system preference',
    async ({ stored, systemPrefersDark }) => {
      mockMatchMedia(systemPrefersDark)

      const loading = await showTheLoadingView(settingsThatStore(stored))

      expect(themeAround(loading)).toEqual({
        theme: stored,
        designLanguage: DEFAULT_DESIGN_LANGUAGE,
      })
    },
  )

  it.each([
    { system: 'light', systemPrefersDark: false },
    { system: 'dark', systemPrefersDark: true },
  ])(
    'follows a $system system preference when no theme is stored',
    async ({ system, systemPrefersDark }) => {
      mockMatchMedia(systemPrefersDark)

      const loading = await showTheLoadingView(new InMemorySettingsPort())

      expect(themeAround(loading)).toEqual({
        theme: system,
        designLanguage: DEFAULT_DESIGN_LANGUAGE,
      })
    },
  )
})

describe('The screen of a start that cannot open its project', () => {
  it('shows the page and its dialog in the stored theme', async () => {
    mockMatchMedia(false)
    stubCapableStorage()
    const ports = createTestPorts()
    await plantFailedProject(ports)

    renderApp(ports, { settings: settingsThatStore('dark') })
    const dialog = await findTheFailedOpenDialog()
    const page = await findTheProjectsPage()

    const darkTheme = { theme: 'dark', designLanguage: DEFAULT_DESIGN_LANGUAGE }
    expect(themeAround(page)).toEqual(darkTheme)
    expect(themeAround(dialog)).toEqual(darkTheme)
  })
})
