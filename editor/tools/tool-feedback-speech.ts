import type { ToolFeedback } from './tool-feedback-context'

/** What a registered tool asked the live region to say: its notice, else its announcement. */
export function toolFeedbackSpeech(feedback: ToolFeedback): string {
  return feedback.notice ?? feedback.announcement ?? ''
}
