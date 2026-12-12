import { describe, it, expect, vi } from 'vitest'
import { createSettingsCommand } from './settings-commands'
import type { CommandContext } from './command'

describe('createSettingsCommand', () => {
  it('is the open-settings command, labeled Settings', () => {
    const command = createSettingsCommand(vi.fn())

    expect(command.id).toBe('open-settings')
    expect(command.label).toBe('Settings')
  })

  it('opens the dialog through the callback when run', () => {
    const onOpenSettings = vi.fn()
    const command = createSettingsCommand(onOpenSettings)

    command.run({} as CommandContext)

    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('is always enabled', () => {
    const command = createSettingsCommand(vi.fn())

    expect(command.isEnabled({} as CommandContext)).toBe(true)
  })
})
