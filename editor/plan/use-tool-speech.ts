import { useState } from 'react'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { toolFeedbackSpeech } from '../tools/tool-feedback-speech'
import type { OverlayEntity } from './overlay-entities'

/**
 * What the registered tool says in the live region. Its announcement ends when the selection on the
 * plan changes after it was shown, so the selection is heard; a notice stays. The selection that
 * arrives in the same commit as a new attempt is the tool's own, so it does not end the sentence.
 *
 * The comparison reads the selected entities and not the selection store, because the plan shows only
 * the elements of its floor, and the store keeps a removed element while a transaction is open.
 */
export function useToolSpeech(selected: readonly OverlayEntity[]): string {
  const { feedback, attempt } = useToolFeedback()
  const selection = selected.map((entity) => entity.id).join()
  const [shown, setShown] = useState({ attempt, selection, ended: false })
  if (shown.attempt !== attempt) setShown({ attempt, selection, ended: false })
  else if (shown.selection !== selection) setShown({ attempt, selection, ended: true })
  return shown.ended ? (feedback.notice ?? '') : toolFeedbackSpeech(feedback)
}
