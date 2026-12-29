import { useEffect, useMemo } from 'react'
import type { DispatchOutcome, ProjectCommand } from '../../core'
import { useEditorSession, type EditorSession } from '../../bridge'
import { createDragTransaction, type DragTransaction } from './drag-transaction'

/** Sends a command as the whole content of an edit. */
export type ApplyCommand = (command: ProjectCommand) => DispatchOutcome

/** The edit of one measure while it is typed, as one undo step. */
export interface LiveEdit {
  /** Shows what the command does. The first call opens the edit, and each later one replaces it. */
  apply: ApplyCommand
  /** Whether a value is applied that is not recorded or given back yet. */
  isOpen(): boolean
  /** Records the edit as one undo step. `unchanged` when no edit is open. */
  commit(): DispatchOutcome
  /** Gives back the project from before the edit. */
  cancel(): void
}

function createLiveEdit(session: EditorSession): LiveEdit {
  let edit: DragTransaction | undefined
  return {
    apply(command) {
      if (!edit?.isActive()) edit = createDragTransaction(session, command.description)
      return edit.update([command])
    },
    isOpen: () => edit?.isActive() ?? false,
    commit: () => edit?.commit() ?? { status: 'unchanged' },
    cancel: () => edit?.cancel(),
  }
}

/**
 * The live edit of the field that calls it. Each field has its own, so the first value of another
 * field commits this edit. An edit that another write has ended takes no more values: the next one
 * starts a new edit. An unmount commits, because a change of the selection
 * takes the field away before it reports a blur.
 */
export function useLiveEdit(): LiveEdit {
  const session = useEditorSession()
  const edit = useMemo(() => createLiveEdit(session), [session])
  useEffect(() => () => void edit.commit(), [edit])
  return edit
}
