import { describe, it, expect } from 'vitest'
import type { ViewMode } from '../viewport/view-mode'
import type { CommandContext } from './command'
import { styleCommandOver } from './view-style-command-test-support'

const context = {} as CommandContext

describe('createViewStyleCommand', () => {
  it('is the toggle-view-style command, bound to T, labeled for the switch it makes', () => {
    const { command } = styleCommandOver('split')

    expect(command.id).toBe('toggle-view-style')
    expect(command.label).toBe('Switch between Daylight and Drafting')
    expect(command.keybindings).toEqual(['T'])
  })

  it('flips the style between daylight and drafting each time it runs', () => {
    const { environment, command } = styleCommandOver('split', 'daylight')

    command.run(context)
    expect(environment.getEnvironment().style).toBe('drafting')

    command.run(context)
    expect(environment.getEnvironment().style).toBe('daylight')
  })

  it('leaves the rest of the environment as it was when it flips the style', () => {
    const { environment, command } = styleCommandOver('split')
    const before = environment.getEnvironment()

    command.run(context)

    expect(environment.getEnvironment()).toEqual({ ...before, style: 'drafting' })
  })

  it.each<ViewMode>(['split', 'preview'])('is enabled while the %s view shows 3D', (mode) => {
    expect(styleCommandOver(mode).command.isEnabled(context)).toBe(true)
  })

  it('is disabled in the plan-only view, which never reads the style', () => {
    expect(styleCommandOver('plan').command.isEnabled(context)).toBe(false)
  })
})
