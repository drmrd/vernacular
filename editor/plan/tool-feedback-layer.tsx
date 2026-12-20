import type { ReactElement } from 'react'
import type { Point } from '../../core'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { CandidateDot } from './candidate-marker'
import { worldToScreen, type Viewport } from './viewport'

function screenPoints(points: readonly Point[], viewport: Viewport): string {
  return points
    .map((point) => {
      const screen = worldToScreen(point, viewport)
      return `${screen.x},${screen.y}`
    })
    .join(' ')
}

function Marks({
  marks,
  viewport,
}: {
  readonly marks: readonly (readonly [Point, Point])[]
  readonly viewport: Viewport
}): ReactElement {
  return (
    <>
      {marks.map(([start, end], index) => {
        const from = worldToScreen(start, viewport)
        const to = worldToScreen(end, viewport)
        return (
          <line
            key={index}
            className="plan-overlay__tool-mark"
            data-testid="plan-tool-mark"
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
          />
        )
      })}
    </>
  )
}

/**
 * The outline, the marked segments, and the candidate point that a registered tool shows over the
 * plan. It is visual only, so it is hidden from assistive technology (the tool's announcement
 * carries the meaning) and takes no pointer events. It renders nothing when the tool shows none of
 * the three.
 */
export function ToolFeedbackLayer({
  viewport,
}: {
  readonly viewport: Viewport
}): ReactElement | null {
  const { outline, marks = [], candidate } = useToolFeedback().feedback
  if (outline === undefined && marks.length === 0 && candidate === undefined) {
    return null
  }
  const candidateScreen = candidate && worldToScreen(candidate, viewport)
  return (
    <div
      className="plan-overlay__tool-feedback"
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      {outline || marks.length > 0 ? (
        <svg className="plan-overlay__tool-feedback-canvas">
          {outline ? (
            <polygon
              className="plan-overlay__tool-outline"
              data-testid="plan-tool-outline"
              points={screenPoints(outline, viewport)}
            />
          ) : null}
          <Marks marks={marks} viewport={viewport} />
        </svg>
      ) : null}
      {candidateScreen ? <CandidateDot screen={candidateScreen} /> : null}
    </div>
  )
}
