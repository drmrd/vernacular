import type { ReactElement } from 'react'
import { toolFeedbackSpeech } from '../tools/tool-feedback-speech'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { usePlanShown } from '../viewport/view-mode'

/**
 * The armed tool's notice and live region in the 3D pane, shown only while the plan that carries
 * them is hidden, so one region speaks in the split view. The notice is aria-hidden because the
 * live region speaks it too. The carrier is keyed by the attempt, so a sentence shown again is
 * spoken again and a ghost move is not.
 */
export function SceneToolStatus(): ReactElement | null {
  const planShown = usePlanShown()
  const { feedback, attempt } = useToolFeedback()
  if (planShown) return null
  return (
    <>
      {feedback.notice ? (
        <div className="scene-pane__tool-notice" data-testid="scene-tool-notice" aria-hidden="true">
          {feedback.notice}
        </div>
      ) : null}
      <div
        className="scene-pane__tool-status"
        data-testid="scene-tool-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span key={attempt}>{toolFeedbackSpeech(feedback)}</span>
      </div>
    </>
  )
}
