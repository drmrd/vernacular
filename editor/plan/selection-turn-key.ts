import type { EditorSession, SelectionStore } from '../../bridge'
import type { ElementEditorRegistry } from '../elements/element-editor'
import { isTextEntry } from './keyboard-guard'
import { turnDirectionOf } from './turn-key'

export interface SelectionTurnContext {
  readonly session: EditorSession
  readonly selection: SelectionStore
  readonly editors: ElementEditorRegistry
  /** Says one sentence in the plan's live region. */
  readonly announce: (sentence: string) => void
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
  ctx.session.dispatch(turn.command)
  ctx.announce(turn.announcement)
}
