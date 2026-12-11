import type { EnvironmentSessionStore } from '../../bridge'
import type { SnapPreferencesStore } from '../plan/snap-preferences-store'
import type { ViewControls } from '../viewport/view-mode'
import type { EditorCommand } from './command'
import { createEditorCommands } from './editor-commands'
import { createEntranceCommands } from './entrance-commands'
import { createSaveCommand } from './save-command'
import { createSettingsCommand } from './settings-commands'
import { createSnapCommands } from './snap-commands'
import { createViewCommands } from './view-commands'
import { createViewStyleCommand } from './view-style-commands'

export interface CommandSetDeps {
  view: ViewControls
  snapStore: SnapPreferencesStore
  environment: EnvironmentSessionStore
  /** Absent when the editor has nothing to save to, which drops the Save command. */
  onSave?: (() => void) | undefined
  /** Absent when nothing can show the Settings dialog, which drops the Settings command. */
  onOpenSettings?: (() => void) | undefined
}

/**
 * The editor's whole command set, assembled once. Both the keys and the palette
 * read from this, so a command can never be reachable by one and missing from the
 * other, and a new command joins both by being added here.
 *
 * Order is resolution order: the first enabled command whose binding matches a
 * keystroke wins, so the editing verbs come before the view and snap toggles.
 */
export function createCommandSet({
  view,
  snapStore,
  environment,
  onSave,
  onOpenSettings,
}: CommandSetDeps): EditorCommand[] {
  return [
    ...createEditorCommands(),
    ...createEntranceCommands(),
    ...createViewCommands(view),
    createViewStyleCommand(view, environment),
    ...createSnapCommands(snapStore),
    ...(onSave ? [createSaveCommand(onSave)] : []),
    ...(onOpenSettings ? [createSettingsCommand(onOpenSettings)] : []),
  ]
}
