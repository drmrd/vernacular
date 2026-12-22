import type { EditorSession, SelectionStore } from '../../bridge'
import type { ElementEditorRegistry } from '../elements/element-editor'
import { isTextEntry } from './keyboard-guard'
import { ownsNewestStep, recordRunStep, type KeyRun } from './key-run'
import { turnDirectionOf } from './turn-key'

/** The presses of R on one element while they own the newest undo step, which is one undo step. */
export interface TurnRun extends KeyRun {
  readonly elementId: string
}

export interface SelectionTurnContext {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly editors: ElementEditorRegistry
  /** Says one sentence in the plan's live region. */
  readonly announce: (sentence: string) => void
  /** The run that the last turn made or went on with. */
  readonly runRef: { current: TurnRun | null }
}

/**
 * The run that a turn of the element goes on with, or a new one when the last run is of another
 * element or no longer owns the newest undo step.
 */
function runOfTurn(ctx: SelectionTurnContext, elementId: string): TurnRun {
  const last = ctx.runRef.current
  const goesOn = last?.elementId === elementId && ownsNewestStep(ctx.session, last)
  const run = goesOn ? last : { elementId }
  ctx.runRef.current = run
  return run
}

/** One keydown under the select tool: R turns the selected element when it is the only one. */
export function handleSelectionTurnKey(event: KeyboardEvent, ctx: SelectionTurnContext): void {
  const direction = turnDirectionOf(event)
  if (direction === null || isTextEntry(event.target)) return
  const [element, ...others] = ctx.selection.getSelectedElements()
  if (element === undefined || others.length > 0) return
  const project = ctx.session.getProject()
  const turn = ctx.editors.editor(element.kind)?.turn?.({ element, direction, project })
  if (turn === undefined) return
  event.preventDefault()
  recordRunStep(ctx.session, runOfTurn(ctx, element.id), turn.command)
  ctx.announce(turn.announcement)
}
