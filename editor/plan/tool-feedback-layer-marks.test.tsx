import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { ToolFeedbackContext, type ToolFeedback } from '../tools/tool-feedback-context'
import { ToolFeedbackLayer } from './tool-feedback-layer'
import type { Viewport } from './viewport'

const VIEWPORT: Viewport = { scale: 0.5, offset: { x: 10, y: 200 } }

const OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 1000, y: 600 },
  { x: 0, y: 600 },
]

function renderLayer(feedback: ToolFeedback): HTMLElement {
  const value = { feedback, attempt: 1, show: () => {}, clear: () => {}, moveOutline: () => {} }
  const { container } = render(
    <ToolFeedbackContext.Provider value={value}>
      <ToolFeedbackLayer viewport={VIEWPORT} />
    </ToolFeedbackContext.Provider>,
  )
  return container
}

describe('ToolFeedbackLayer without marks', () => {
  it('draws no mark for an outline when the feedback has no marks', () => {
    renderLayer({ outline: OUTLINE })

    expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })
})
