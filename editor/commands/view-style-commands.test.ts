import { describe, it, expect, vi } from 'vitest'
import { createEnvironmentSessionStore } from '../../bridge'
import { DEFAULT_ENVIRONMENT_STATE, type ViewStyle } from '../../core'
import type { ViewControls, ViewMode } from '../viewport/view-mode'
import type { CommandContext } from './command'
import { createViewStyleCommand } from './view-style-commands'

const context = {} as CommandContext

function build(mode: ViewMode, style: ViewStyle = 'daylight') {
  const environment = createEnvironmentSessionStore({ ...DEFAULT_ENVIRONMENT_STATE, style })
  const view = { mode, setMode: vi.fn() } as ViewControls
  return { environment, command: createViewStyleCommand(view, environment) }
}

describe('createViewStyleCommand', () => {
  it('is the toggle-view-style command, bound to T, labeled for the switch it makes', () => {
    const { command } = build('split')

    expect(command.id).toBe('toggle-view-style')
    expect(command.label).toBe('Switch between Daylight and Drafting')
    expect(command.keybindings).toEqual(['T'])
  })

  it('flips the style between daylight and drafting each time it runs', () => {
    const { environment, command } = build('split', 'daylight')

    command.run(context)
    expect(environment.getEnvironment().style).toBe('drafting')

    command.run(context)
    expect(environment.getEnvironment().style).toBe('daylight')
  })

  it('leaves the rest of the environment as it was when it flips the style', () => {
    const { environment, command } = build('split')
    const before = environment.getEnvironment()

    command.run(context)

    expect(environment.getEnvironment()).toEqual({ ...before, style: 'drafting' })
  })

  it.each<ViewMode>(['split', 'preview'])('is enabled while the %s view shows 3D', (mode) => {
    expect(build(mode).command.isEnabled(context)).toBe(true)
  })

  it('is disabled in the plan-only view, which never reads the style', () => {
    expect(build('plan').command.isEnabled(context)).toBe(false)
  })
})
