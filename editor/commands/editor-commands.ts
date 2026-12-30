import { removableElements, removeElements, withoutMissingElements } from '../../core'
import type { CommandContext, EditorCommand } from './command'

function removableSelection(context: CommandContext) {
  return removableElements(context.kinds, context.selection.getSelectedElements())
}

/**
 * The single owner of Delete and Backspace: one keystroke removes every selected
 * element whose kind can be removed, as one history entry, then clears the selection.
 * The plan's selection keyboard deliberately leaves the key alone, so nothing removes
 * the same element twice and a deleted wall comes back on one undo. An undo leaves the
 * elements it removes in the selection, so only those still in the project are announced.
 */
function deleteSelection(context: CommandContext): void {
  const removable = removableSelection(context)
  if (removable.length === 0) {
    return
  }
  const deleted = withoutMissingElements(context.session.getProject(), context.kinds, removable)
  const outcome = context.session.dispatch(removeElements(removable))
  context.selection.clear()
  if (outcome.status !== 'rejected' && deleted.length > 0) {
    context.announceDeleted?.(deleted)
  }
}

const undoCommand: EditorCommand = {
  id: 'undo',
  label: 'Undo',
  keybindings: ['Mod+Z'],
  isEnabled: (context) => context.session.canUndo(),
  run: (context) => {
    context.session.undo()
  },
}

const redoCommand: EditorCommand = {
  id: 'redo',
  label: 'Redo',
  keybindings: ['Mod+Shift+Z', 'Mod+Y'],
  isEnabled: (context) => context.session.canRedo(),
  run: (context) => {
    context.session.redo()
  },
}

// While a tool works on the selected element, Delete and Backspace must not remove it.
const deleteSelectionCommand: EditorCommand = {
  id: 'delete-selection',
  label: 'Delete selection',
  keybindings: ['Delete', 'Backspace'],
  isEnabled: (context) =>
    !context.armedToolKeepsSelection && removableSelection(context).length > 0,
  run: deleteSelection,
}

// While a tool works on the selected element, Escape leaves the tool and keeps the selection.
const deselectCommand: EditorCommand = {
  id: 'deselect',
  label: 'Deselect',
  keybindings: ['Escape'],
  isEnabled: (context) =>
    !context.armedToolKeepsSelection && context.selection.getSelectedIds().size > 0,
  run: (context) => {
    context.selection.clear()
  },
}

/** The palette's own opener, which the open palette leaves out of its list. */
export const OPEN_PALETTE_COMMAND_ID = 'open-command-palette'

const openCommandPaletteCommand: EditorCommand = {
  id: OPEN_PALETTE_COMMAND_ID,
  label: 'Command palette',
  keybindings: ['Mod+K'],
  isEnabled: () => true,
  run: (context) => {
    context.openPalette()
  },
}

/** The editor's command set: undo, redo, delete, deselect, and the palette opener. */
export function createEditorCommands(): EditorCommand[] {
  return [
    undoCommand,
    redoCommand,
    deleteSelectionCommand,
    deselectCommand,
    openCommandPaletteCommand,
  ]
}
