import type { ToolFeedback, ToolFeedbackValue } from '../tools/tool-feedback-context'

/** A feedback value whose operations do nothing, for drawing the layer from a fixed feedback. */
export function inertToolFeedbackValue(feedback: ToolFeedback): ToolFeedbackValue {
  return {
    feedback,
    attempt: 1,
    show: () => {},
    showOnce: () => {},
    clear: () => {},
    moveOutline: () => {},
    removeOutline: () => {},
    moveGhost: () => {},
  }
}
