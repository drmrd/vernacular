import type { EditorCommand } from './command'

/** The command that opens the Settings dialog, so the palette reaches the device settings the header button does. */
export function createSettingsCommand(onOpenSettings: () => void): EditorCommand {
  return {
    id: 'open-settings',
    label: 'Settings',
    keybindings: [],
    isEnabled: () => true,
    run: () => onOpenSettings(),
  }
}
