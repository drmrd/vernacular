import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { ToolFeedbackContext, type ToolFeedback } from '../tools/tool-feedback-context'
import { ToolFeedbackLayer } from './tool-feedback-layer'
import { worldToScreen, type Viewport } from './viewport'

const VIEWPORT: Viewport = { scale: 0.5, offset: { x: 10, y: 200 } }

const OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 1000, y: 600 },
  { x: 0, y: 600 },
]
const CANDIDATE: Point = { x: 400, y: 250 }

function renderLayer(feedback: ToolFeedback): HTMLElement {
  const value = {
    feedback,
    attempt: 1,
    show: () => {},
    showOnce: () => {},
    clear: () => {},
    moveOutline: () => {},
    removeOutline: () => {},
  }
  const { container } = render(
    <ToolFeedbackContext.Provider value={value}>
      <ToolFeedbackLayer viewport={VIEWPORT} />
    </ToolFeedbackContext.Provider>,
  )
  return container
}

function pointsOf(polygon: Element): number[][] {
  const text = polygon.getAttribute('points') ?? ''
  const numbers = text
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  const pairs: number[][] = []
  for (let i = 0; i < numbers.length; i += 2) pairs.push(numbers.slice(i, i + 2))
  return pairs
}

describe('ToolFeedbackLayer', () => {
  it('draws the outline as one polygon through the screen positions of its points, in order', () => {
    renderLayer({ outline: OUTLINE })

    const polygon = screen.getByTestId('plan-tool-outline')
    expect(polygon.tagName.toLowerCase()).toBe('polygon')
    const expected = OUTLINE.map((point) => {
      const screenPoint = worldToScreen(point, VIEWPORT)
      return [screenPoint.x, screenPoint.y]
    })
    expect(pointsOf(polygon)).toEqual(expected)
    expect(screen.queryByTestId('plan-authoring-candidate')).toBeNull()
  })

  it('marks the candidate at its screen position with the built-in candidate marker', () => {
    renderLayer({ candidate: CANDIDATE })

    const marker = screen.getByTestId('plan-authoring-candidate')
    const at = worldToScreen(CANDIDATE, VIEWPORT)
    expect(marker.style.left).toBe(`${at.x}px`)
    expect(marker.style.top).toBe(`${at.y}px`)
    expect(marker).toHaveClass('plan-overlay__candidate')
    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
  })

  it('draws the outline and the candidate together', () => {
    renderLayer({ outline: OUTLINE, candidate: CANDIDATE })

    expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    expect(screen.getByTestId('plan-authoring-candidate')).toBeInTheDocument()
  })

  it('renders nothing when the feedback has no outline and no candidate', () => {
    const container = renderLayer({ notice: 'No room for a stamp', announcement: 'Stamped' })

    expect(container).toBeEmptyDOMElement()
  })

  it('is hidden from assistive technology and takes no pointer events', () => {
    const container = renderLayer({ outline: OUTLINE, candidate: CANDIDATE })

    const layer = container.firstElementChild as HTMLElement
    expect(layer).toContainElement(screen.getByTestId('plan-tool-outline'))
    expect(layer).toContainElement(screen.getByTestId('plan-authoring-candidate'))
    expect(layer).toHaveAttribute('aria-hidden', 'true')
    expect(layer.style.pointerEvents).toBe('none')
  })
})
