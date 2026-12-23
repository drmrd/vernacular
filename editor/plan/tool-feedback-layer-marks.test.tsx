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

const CANDIDATE: Point = { x: 400, y: 250 }

type Segment = readonly [Point, Point]

const MARKS: readonly Segment[] = [
  [
    { x: 7000, y: -100 },
    { x: 7000, y: -2500 },
  ],
  [
    { x: 7000, y: -2500 },
    { x: 1000, y: -2500 },
  ],
  [
    { x: 1000, y: -2500 },
    { x: 1000, y: -100 },
  ],
]

/** The two ends of a drawn mark, read back from the attributes of its line. */
function endsOf(line: Element): Segment {
  const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map((name) =>
    Number(line.getAttribute(name)),
  ) as [number, number, number, number]
  return [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ]
}

describe('ToolFeedbackLayer with marks', () => {
  it('draws one line for each mark, through the screen positions of its ends, in order', () => {
    renderLayer({ marks: MARKS })

    const lines = screen.getAllByTestId('plan-tool-mark')
    expect(lines.map((line) => line.tagName.toLowerCase())).toEqual(['line', 'line', 'line'])
    expect(lines.map(endsOf)).toEqual(
      MARKS.map(([from, to]) => [worldToScreen(from, VIEWPORT), worldToScreen(to, VIEWPORT)]),
    )
  })

  it('draws marks with no outline and no candidate, so the layer is not empty', () => {
    const container = renderLayer({ marks: MARKS })

    expect(container).not.toBeEmptyDOMElement()
    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
    expect(screen.queryByTestId('plan-authoring-candidate')).toBeNull()
  })

  it('draws the marks together with the outline and the candidate', () => {
    renderLayer({ outline: OUTLINE, candidate: CANDIDATE, marks: MARKS })

    expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    expect(screen.getByTestId('plan-authoring-candidate')).toBeInTheDocument()
    expect(screen.getAllByTestId('plan-tool-mark')).toHaveLength(MARKS.length)
  })

  it('hides the marks from assistive technology and lets pointer events through', () => {
    const container = renderLayer({ marks: MARKS })

    const layer = container.firstElementChild as HTMLElement
    for (const line of screen.getAllByTestId('plan-tool-mark')) {
      expect(layer).toContainElement(line)
    }
    expect(layer).toHaveAttribute('aria-hidden', 'true')
    expect(layer.style.pointerEvents).toBe('none')
  })

  it('draws nothing for an empty list of marks and no outline or candidate', () => {
    const container = renderLayer({ marks: [] })

    expect(container).toBeEmptyDOMElement()
  })
})

describe('ToolFeedbackLayer without marks', () => {
  it('draws no mark for an outline when the feedback has no marks', () => {
    renderLayer({ outline: OUTLINE })

    expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('draws no mark for an empty list of marks', () => {
    renderLayer({ outline: OUTLINE, marks: [] })

    expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })
})
