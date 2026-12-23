import { useCallback } from 'react'
import type { DispatchOutcome } from '../../core'
import { useToolFeedback } from '../tools/tool-feedback-context'
import type { TransactionDragOptions } from './use-transaction-drag'

/**
 * Says over the plan why a rule refused the last step of a drag, and takes the sentence down at a
 * step that is allowed and when the drag is cancelled. The release commits the steps before the
 * refusal, which ends the sentence, so it is put back there and not said a second time.
 */
export function useDragRefusal(): Required<
  Pick<TransactionDragOptions<unknown>, 'shown' | 'cancelled'>
> {
  const { feedback, show, showOnce } = useToolFeedback()
  const shown = (_held: unknown, _outcome: DispatchOutcome, refusal: string | null): void =>
    showOnce(refusal === null ? {} : { notice: refusal })
  const cancelled = useCallback(() => {
    if (feedback.notice !== undefined) show({})
  }, [feedback.notice, show])
  return { shown, cancelled }
}
