import { useCallback } from 'react'
import type { DispatchOutcome } from '../../core'
import { useToolFeedback } from '../tools/tool-feedback-context'
import type { TransactionDragOptions } from './use-transaction-drag'

/**
 * Says over the plan why a rule refused the last step of a drag, and takes the sentence down at a
 * step that is allowed and when the drag is cancelled. A sentence that already stands is not shown
 * again, so a drag says it once. A change to the session ends it, so after one it is said again.
 */
export function useDragRefusal(): Required<
  Pick<TransactionDragOptions<unknown>, 'shown' | 'cancelled'>
> {
  const { feedback, show } = useToolFeedback()
  const shown = (_held: unknown, { status }: DispatchOutcome, refusal: string | null): void => {
    const standing = status === 'applied' ? null : (feedback.notice ?? null)
    if (refusal !== standing) show(refusal === null ? {} : { notice: refusal })
  }
  const cancelled = useCallback(() => {
    if (feedback.notice !== undefined) show({})
  }, [feedback.notice, show])
  return { shown, cancelled }
}
