import { readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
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
  declaredValue,
  leafRules,
  type CssRule,
} from '../editor/design-system/css-token-test-support'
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

/** The rules of every stylesheet that a module below `directory` imports. */
function rulesImportedBelow(directory: string): CssRule[] {
  const modules = readdirSync(resolve(process.cwd(), directory), { recursive: true })
    .map((entry) => resolve(process.cwd(), directory, String(entry)))
    .filter((path) => /\.tsx?$/.test(path) && !/\.test\.tsx?$/.test(path))
  const stylesheets = modules.flatMap((path) =>
    [...readFileSync(path, 'utf8').matchAll(/^import '(\.[^']+\.css)'/gm)].map((match) =>
      resolve(dirname(path), String(match[1])),
    ),
  )
  return [...new Set(stylesheets)].flatMap((path) => leafRules(readFileSync(path, 'utf8')))
}

function selects(rule: CssRule, element: Element): boolean {
  try {
    return element.matches(rule.selector)
  } catch {
    // A keyframe step or a selector that jsdom cannot parse selects no element here.
    return false
  }
}

/** What the imported rules paint on each element from `element` up to its themed element. */
function paintsAround(element: HTMLElement, rules: CssRule[]) {
  const themed = element.closest('[data-theme]')
  const paints = []
  for (
    let node: Element | null = element;
    node;
    node = node === themed ? null : node.parentElement
  ) {
    const bodies = rules.filter((rule) => selects(rule, node)).map((rule) => rule.body)
    const last = (property: string) =>
      bodies.flatMap((body) => declaredValue(body, property) ?? []).at(-1)
    paints.push({
      background: last('background-color') ?? last('background'),
      text: last('color'),
      minHeight: last('min-height'),
    })
  }
  return paints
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

  // jsdom applies no imported stylesheet, so this reads the declarations that select the view.
  it('paints a surface of at least the window height in the colors of the theme', async () => {
    mockMatchMedia(false)

    const loading = await showTheLoadingView(settingsThatStore('dark'))

    const rules = [...rulesImportedBelow('app'), ...rulesImportedBelow('editor/design-system')]
    expect(paintsAround(loading, rules)).toContainEqual({
      background: 'var(--color-surface)',
      text: 'var(--color-text)',
      minHeight: expect.stringMatching(/^100[ds]?vh$/),
    })
  })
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
