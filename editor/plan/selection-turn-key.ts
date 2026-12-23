import type { EditorSession, SelectionStore } from '../../bridge'
import type { ElementEditorRegistry } from '../elements/element-editor'
import { isTextEntry } from './keyboard-guard'
import { recordRunStep, type KeyRun } from './key-run'
import { rejectionMessage } from './rejection-message'
import { turnDirectionOf } from './turn-key'

/** The presses of R on one element, which are one undo step until another change ends the run. */
export interface TurnRun extends KeyRun {
  readonly elementId: string
}

export interface SelectionTurnContext {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly editors: ElementEditorRegistry
  /** Says one sentence in the plan's live region. */
  readonly announce: (sentence: string) => void
  /** Shows the sentence of the rule that refused a turn over the plan, and speaks it. */
  readonly showRefusal: (sentence: string) => void
  /** The run that the last turn made or went on with. */
  readonly runRef: { current: TurnRun | null }
}

/**
 * The run that a turn of the element goes on with, or a new one when the last run is of another
 * element. When another change has ended the run, `recordRunStep` starts a new undo step for it.
 */
function runOfTurn(ctx: SelectionTurnContext, elementId: string): TurnRun {
  const last = ctx.runRef.current
  const run = last?.elementId === elementId ? last : { elementId }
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
  const outcome = recordRunStep(ctx.session, runOfTurn(ctx, element.id), turn.command)
  const refusal = rejectionMessage(outcome)
  if (refusal === null) ctx.announce(turn.announcement)
  else ctx.showRefusal(refusal)
}
