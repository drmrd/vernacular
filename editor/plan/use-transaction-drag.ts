import { useCallback, useEffect, useRef } from 'react'
import type { DispatchOutcome, Point, ProjectCommand } from '../../core'
import type { EditorSession } from '../../bridge'
import type { ToolId } from '../tools/active-tool-context'
import { createDragTransaction, type DragTransaction } from './drag-transaction'
import { rejectionMessage } from './rejection-message'
import { usePlanDrag, type PlanDragHandlers, type ReleaseModifiers } from './use-plan-drag'
import type { Viewport } from './viewport'

const ESCAPE_KEY = 'Escape'

/** What a drag belongs to: a change of either ends it. */
export interface DragScope {
  tool: ToolId
  activeFloorId: string | null
}

/** One step of a drag: what it holds now, and the commands of the whole drag from the press. */
export interface DragStep<Held> {
  held: Held
  commands: readonly ProjectCommand[]
}

export interface TransactionDragOptions<Held> {
  session: EditorSession
  /** The name of the undo step that the release records. */
  description: string
  viewport: Viewport
  scope: DragScope
  /** What a press at this point takes hold of, or null when it is on nothing that this drag moves. */
  grab: (at: Point) => Held | null
  /** The drag with the pointer at this point. */
  step: (held: Held, at: Point) => DragStep<Held>
  /**
   * Runs after each send to the session, a step or the commit at the release, with what the send
   * did. What it shows then comes after the change, which ends a sentence that stood before it. A
   * drag that another write has ended sends nothing more, so it shows nothing more. `refusal` is the
   * sentence of the rule that refused the last step, which a commit of the steps before it keeps.
   */
  shown?: (held: Held, outcome: DispatchOutcome, refusal: string | null) => void
  /** Acts, at the point of the press, on a press that was released before it became a drag. */
  click?: ((pressedAt: Point, modifiers: ReleaseModifiers) => void) | undefined
  /** Runs when Escape or a pointer cancel ends the drag. */
  cancelled?: () => void
}

export interface TransactionDrag<Held> {
  /**
   * What the press took, as the last step left it, or null when no drag is in progress. Another
   * write ends the drag, although the pointer stays held until the release.
   */
  held: Held | null
  /** Takes the last step again where the pointer stands, for a change the pointer did not make. */
  stepAgain: () => void
  handlers: PlanDragHandlers
}

interface Holding<Held> {
  held: Held
  pressedAt: Point
  /** Holds the drag in the session from the first step until the release. */
  transaction: DragTransaction
  /** Where the pointer last moved the drag to, or undefined before the first move. */
  at?: Point
  /** The sentence of the rule that refused the last step, or null. */
  refusal: string | null
}

/** Whether another write has ended the drag, whose transaction opens at the first step. */
function isEndedElsewhere<Held>({ at, transaction }: Holding<Held>): boolean {
  return at !== undefined && !transaction.isActive()
}

/**
 * Escape ends the drag and gives back the document as it was at the press. The listener runs in the
 * capture phase and stops the key there, so the same press does not clear the selection too.
 */
function useCancelOnEscape(transaction: DragTransaction | undefined, letGo: () => void): void {
  useEffect(() => {
    if (transaction === undefined) return undefined
    const listener = (event: KeyboardEvent): void => {
      if (event.key !== ESCAPE_KEY) return
      event.stopImmediatePropagation()
      transaction.cancel()
      letGo()
    }
    window.addEventListener('keydown', listener, true)
    return () => window.removeEventListener('keydown', listener, true)
  }, [transaction, letGo])
}

/** Discards the drag in progress when its scope changes or the plan unmounts. */
function useDiscardOutOfScope(
  transaction: DragTransaction | undefined,
  letGo: () => void,
  { tool, activeFloorId }: DragScope,
): void {
  // Read through a ref, not a dependency: as a dependency, the press would fire the effect and
  // discard the drag that it just began.
  const transactionRef = useRef(transaction)
  transactionRef.current = transaction
  useEffect(() => {
    const unfinished = transactionRef.current
    if (unfinished === undefined) return
    unfinished.cancel()
    letGo()
  }, [tool, activeFloorId, letGo])
  useEffect(() => () => transactionRef.current?.cancel(), [])
}

/**
 * The drag after a step to this point. A drag that another write has ended takes no more steps; the
 * copy makes the plan render again without what the drag showed.
 */
function sendStep<Held>(
  holding: Holding<Held>,
  at: Point,
  { step, shown }: Pick<TransactionDragOptions<Held>, 'step' | 'shown'>,
): Holding<Held> {
  if (isEndedElsewhere(holding)) return { ...holding }
  const next = step(holding.held, at)
  const outcome = holding.transaction.update(next.commands)
  const refusal = rejectionMessage(outcome)
  shown?.(next.held, outcome, refusal)
  return { ...holding, held: next.held, at, refusal }
}

/**
 * One drag on the plan as one undo step: the press opens a drag transaction, each step sends the
 * whole drag so far into it, and the release commits it. Escape, a pointer cancel, a change of the
 * scope, and an unmount discard it.
 */
export function useTransactionDrag<Held>(
  options: TransactionDragOptions<Held>,
): TransactionDrag<Held> {
  const { session, description, viewport, scope, grab, shown, click, cancelled } = options
  const stepTo = (holding: Holding<Held>, at: Point) => sendStep(holding, at, options)
  const { held, update, letGo, handlers } = usePlanDrag<Holding<Held>>({
    viewport,
    grab: (at) => {
      const grabbed = grab(at)
      if (grabbed === null) return null
      const transaction = createDragTransaction(session, description)
      return { held: grabbed, pressedAt: at, transaction, refusal: null }
    },
    move: stepTo,
    drop: (holding, at) => {
      const last = stepTo(holding, at)
      if (isEndedElsewhere(last)) return
      const outcome = holding.transaction.commit()
      shown?.(last.held, outcome, last.refusal)
    },
    click: ({ pressedAt }, _releasedAt, modifiers) => click?.(pressedAt, modifiers),
    cancel: ({ transaction }) => {
      transaction.cancel()
      cancelled?.()
    },
  })
  const letGoUnfinished = useCallback(() => {
    letGo()
    cancelled?.()
  }, [letGo, cancelled])
  useCancelOnEscape(held?.transaction, letGoUnfinished)
  useDiscardOutOfScope(held?.transaction, letGo, scope)
  return {
    held: held === null || isEndedElsewhere(held) ? null : held.held,
    stepAgain: () => update((holding) => (holding.at ? stepTo(holding, holding.at) : holding)),
    handlers,
  }
}
