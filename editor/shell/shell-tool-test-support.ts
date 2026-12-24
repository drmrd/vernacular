import { act, render } from '@testing-library/react'
import { createElement } from 'react'
import { vi } from 'vitest'
import {
  createActiveFloorStore,
  createSelectionStore,
  type ScenePlacementStore,
} from '../../bridge'
import { createEmptyProject, createFloor } from '../../core'
import { createEditorSession } from '../../session/testing'
import { BUILTIN_TOOLS } from '../tools/builtin-tools'
import { createToolRegistry, type ToolEntry } from '../tools/tool-entry'
import type { ToolFeedbackValue } from '../tools/tool-feedback-context'
import type { ThemeChoice } from '../design-system'
import type { ViewMode } from '../viewport/view-mode'
import { ShellHarness, type ShellRead } from './shell-tool-harness-test-support'

const GROUND_FLOOR_ID = 'ground'
const TOKEN = '--color-canvas-ghost'

export interface MountShellOptions {
  /** Tools registered beside the built-in ones. */
  readonly tools?: readonly ToolEntry[]
  /** The tool armed on the mount; Select when absent. */
  readonly initialTool?: string
  /** The view mode the shell shows after the mount; the plan view when absent. */
  readonly viewMode?: ViewMode
}

function emptyHouse() {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: GROUND_FLOOR_ID })]
  return project
}

/**
 * The real shell providers over an empty ground floor, with tools of the test beside the built-in
 * ones, and readers for what the shell holds: the 3D pane's placement store, the tool feedback, the
 * active tool, and the view mode. No plan or 3D pane is mounted, so what the tests read is what the
 * shell itself keeps.
 */
export function mountShell({ tools = [], initialTool, viewMode }: MountShellOptions = {}) {
  const session = createEditorSession(emptyHouse())
  const selection = createSelectionStore()
  let latest: ShellRead | undefined
  const read = (): ShellRead => {
    if (latest === undefined) throw new Error('the shell has not rendered the reader')
    return latest
  }
  const view = render(
    createElement(ShellHarness, {
      registry: createToolRegistry([...BUILTIN_TOOLS.tools, ...tools]),
      session,
      selection,
      activeFloor: createActiveFloorStore(GROUND_FLOOR_ID),
      initialTool,
      report: (value) => (latest = value),
    }),
  )
  if (viewMode !== undefined) act(() => read().view.setMode(viewMode))
  return {
    session,
    selection,
    unmount: view.unmount,
    /** The 3D pane's placement store, which the shell makes. */
    store: (): ScenePlacementStore => {
      const { store } = read()
      if (store === null) throw new Error('the shell holds no placement store')
      return store
    },
    feedback: (): ToolFeedbackValue => read().feedback,
    activeTool: (): string => read().activeTool.tool,
    setTool: (tool: string): void => act(() => read().activeTool.setTool(tool)),
    setViewMode: (mode: ViewMode): void => act(() => read().view.setMode(mode)),
    /** Chooses the theme, as the theme control of the settings does. */
    setTheme: (choice: ThemeChoice): void => act(() => read().setTheme(choice)),
  }
}

/**
 * Makes the ghost color token read `value` for every element, as the real stylesheet would in the
 * app, and leaves the rest of the computed style as jsdom has it. Restore with `vi.restoreAllMocks`.
 */
export function stubGhostColorToken(value: string): void {
  const real = window.getComputedStyle.bind(window)
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = real(element, pseudo)
    return new Proxy(style, {
      get(target, property) {
        if (property === 'getPropertyValue') {
          return (name: string) => (name === TOKEN ? value : target.getPropertyValue(name))
        }
        const member: unknown = Reflect.get(target, property)
        return typeof member === 'function' ? member.bind(target) : member
      },
    })
  })
}
