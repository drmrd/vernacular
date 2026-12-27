import type { ElementKindRegistry, ElementRef, SceneGraph } from '../../core'
import type { EditorSession, SelectionStore } from '../../bridge'
import { parseKeybinding, eventToKeystroke, keystrokesMatch, type KeyEventLike } from './keybinding'

export interface CommandContext {
  session: EditorSession
  selection: SelectionStore
  graph: SceneGraph
  kinds: ElementKindRegistry
  activeFloorId: string | null
  /** True while the armed tool works on the selected element. */
  armedToolKeepsSelection: boolean
  openPalette: () => void
  /** Speaks which elements were deleted. Called after the delete, with labels read before it. */
  announceDeleted?: (elements: readonly ElementRef[]) => void
}

export interface EditorCommand {
  id: string
  label: string
  keybindings: string[]
  isEnabled: (context: CommandContext) => boolean
  run: (context: CommandContext) => void
}

/** Find the first enabled command whose keybinding matches the event, or null. */
// eslint-disable-next-line max-params -- the command list, the event, the platform flag, and the context are the minimal inputs to resolve a keystroke
export function resolveCommandForEvent(
  commands: EditorCommand[],
  event: KeyEventLike,
  isMac: boolean,
  context: CommandContext,
): EditorCommand | null {
  const keystroke = eventToKeystroke(event, isMac)
  for (const command of commands) {
    if (!command.isEnabled(context)) {
      continue
    }
    const matches = command.keybindings.some((binding) =>
      keystrokesMatch(parseKeybinding(binding), keystroke),
    )
    if (matches) {
      return command
    }
  }
  return null
}
