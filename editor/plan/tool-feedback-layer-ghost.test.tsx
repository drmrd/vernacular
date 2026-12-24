import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  ToolFeedbackContext,
  type ToolFeedback,
  type ToolGhost,
} from '../tools/tool-feedback-context'
import { ToolFeedbackLayer } from './tool-feedback-layer'
import { inertToolFeedbackValue } from './tool-feedback-test-support'
import { worldToScreen, type Viewport } from './viewport'

const VIEWPORT: Viewport = { scale: 0.5, offset: { x: 10, y: 200 } }

const TREAD: readonly Point[] = [
  { x: 1000, y: 0 },
  { x: 2200, y: 0 },
  { x: 2200, y: -280 },
  { x: 1000, y: -280 },
]
const ARROW: readonly Point[] = [
  { x: 1600, y: -100 },
  { x: 1600, y: 600 },
]
const SIDE: readonly [Point, Point] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
]
const PRISM = {
  footprint: TREAD,
  bottom: -1200,
  top: -900,
}

function ghostOf(overrides: Partial<ToolGhost> = {}): ToolGhost {
  return {
    shapes: [
      { points: TREAD, closed: true },
      { points: ARROW, closed: false },
    ],
    prisms: [PRISM],
    snapped: true,
    ...overrides,
  }
}

function renderLayer(feedback: ToolFeedback): HTMLElement {
  const { container } = render(
    <ToolFeedbackContext.Provider value={inertToolFeedbackValue(feedback)}>
      <ToolFeedbackLayer viewport={VIEWPORT} />
    </ToolFeedbackContext.Provider>,
  )
  return container
}

function screenPointsOf(points: readonly Point[]): string {
  return points
    .map((point) => {
      const at = worldToScreen(point, VIEWPORT)
      return `${at.x},${at.y}`
    })
    .join(' ')
}

function normalized(points: string | null): string {
  return (points ?? '')
    .trim()
    .split(/[\s,]+/)
    .join(' ')
}

describe('ToolFeedbackLayer with a ghost', () => {
  it('draws a closed shape as a polygon at the screen points of the viewport', () => {
    renderLayer({ ghost: ghostOf() })

    const polygons = screen.getAllByTestId('plan-tool-ghost')
    expect(polygons).toHaveLength(1)
    const [polygon] = polygons
    expect(polygon?.tagName.toLowerCase()).toBe('polygon')
    expect(polygon).toHaveClass('plan-overlay__tool-ghost')
    expect(normalized(polygon?.getAttribute('points') ?? null)).toBe(
      normalized(screenPointsOf(TREAD)),
    )
  })

  it('draws an open shape as a polyline at the screen points of the viewport', () => {
    renderLayer({ ghost: ghostOf() })

    const lines = screen.getAllByTestId('plan-tool-ghost-line')
    expect(lines).toHaveLength(1)
    const [line] = lines
    expect(line?.tagName.toLowerCase()).toBe('polyline')
    expect(line).toHaveClass('plan-overlay__tool-ghost-line')
    expect(normalized(line?.getAttribute('points') ?? null)).toBe(normalized(screenPointsOf(ARROW)))
  })

  it('draws one element for each shape, in the order given', () => {
    const second: readonly Point[] = TREAD.map((point) => ({ x: point.x, y: point.y - 280 }))
    renderLayer({
      ghost: ghostOf({
        shapes: [
          { points: TREAD, closed: true },
          { points: second, closed: true },
          { points: second, closed: true },
        ],
      }),
    })

    const polygons = screen.getAllByTestId('plan-tool-ghost')
    expect(polygons).toHaveLength(3)
    expect(normalized(polygons[1]?.getAttribute('points') ?? null)).toBe(
      normalized(screenPointsOf(second)),
    )
    expect(screen.queryByTestId('plan-tool-ghost-line')).toBeNull()
  })

  it('marks every shape of a ghost that is not snapped as floating', () => {
    renderLayer({ ghost: ghostOf({ snapped: false }) })

    const shapes = [
      ...screen.getAllByTestId('plan-tool-ghost'),
      ...screen.getAllByTestId('plan-tool-ghost-line'),
    ]
    expect(shapes).toHaveLength(2)
    for (const shape of shapes) {
      expect(shape).toHaveAttribute('data-floating', 'true')
      expect(shape).toHaveClass('plan-overlay__tool-ghost--floating')
    }
  })

  it('does not mark the shapes of a snapped ghost as floating', () => {
    renderLayer({ ghost: ghostOf({ snapped: true }) })

    const shapes = [
      ...screen.getAllByTestId('plan-tool-ghost'),
      ...screen.getAllByTestId('plan-tool-ghost-line'),
    ]
    for (const shape of shapes) {
      expect(shape).not.toHaveAttribute('data-floating')
      expect(shape).not.toHaveClass('plan-overlay__tool-ghost--floating')
    }
  })

  it('draws a ghost with no outline, mark, or candidate', () => {
    const container = renderLayer({ ghost: ghostOf() })

    expect(container).not.toBeEmptyDOMElement()
    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
    expect(screen.queryByTestId('plan-authoring-candidate')).toBeNull()
  })

  it('draws the marks and the ghost together', () => {
    renderLayer({ marks: [SIDE], ghost: ghostOf() })

    expect(screen.getAllByTestId('plan-tool-mark')).toHaveLength(1)
    expect(screen.getAllByTestId('plan-tool-ghost')).toHaveLength(1)
  })

  it('draws nothing for the prisms, which only the 3D pane shows', () => {
    const shapes = [{ points: TREAD, closed: true }]
    const container = renderLayer({ ghost: ghostOf({ shapes, prisms: [PRISM, PRISM] }) })

    expect(screen.getAllByTestId('plan-tool-ghost')).toHaveLength(1)
    expect(container.querySelectorAll('polygon, polyline')).toHaveLength(1)
  })

  it('is hidden from assistive technology and takes no pointer events', () => {
    const container = renderLayer({ ghost: ghostOf() })

    const layer = container.firstElementChild as HTMLElement
    expect(layer).toContainElement(screen.getByTestId('plan-tool-ghost'))
    expect(layer).toHaveAttribute('aria-hidden', 'true')
    expect(layer.style.pointerEvents).toBe('none')
  })
})
