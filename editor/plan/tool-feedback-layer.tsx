import type { ReactElement } from 'react'
import type { Point } from '../../core'
import { useToolFeedback, type ToolFeedback, type ToolGhost } from '../tools/tool-feedback-context'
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

function Ghost({
  ghost,
  viewport,
}: {
  readonly ghost: ToolGhost
  readonly viewport: Viewport
}): ReactElement {
  const floating = ghost.snapped ? undefined : 'true'
  const floatingClass = ghost.snapped ? '' : ' plan-overlay__tool-ghost--floating'
  return (
    <>
      {ghost.shapes.map((shape, index) =>
        shape.closed ? (
          <polygon
            key={index}
            className={`plan-overlay__tool-ghost${floatingClass}`}
            data-testid="plan-tool-ghost"
            points={screenPoints(shape.points, viewport)}
            data-floating={floating}
          />
        ) : (
          <polyline
            key={index}
            className={`plan-overlay__tool-ghost-line${floatingClass}`}
            data-testid="plan-tool-ghost-line"
            points={screenPoints(shape.points, viewport)}
            data-floating={floating}
          />
        ),
      )}
    </>
  )
}

function drawsOnCanvas({ outline, marks = [], ghost }: ToolFeedback): boolean {
  return outline !== undefined || marks.length > 0 || ghost !== undefined
}

/**
 * The outline, the marked segments, the ghost, and the candidate point that a registered tool shows
 * over the plan. It is visual only, so it is hidden from assistive technology (the tool's
 * announcement carries the meaning) and takes no pointer events. It renders nothing when the tool
 * shows none of the four.
 */
export function ToolFeedbackLayer({
  viewport,
}: {
  readonly viewport: Viewport
}): ReactElement | null {
  const { feedback } = useToolFeedback()
  const { outline, marks = [], candidate, ghost } = feedback
  const onCanvas = drawsOnCanvas(feedback)
  if (!onCanvas && candidate === undefined) {
    return null
  }
  const candidateScreen = candidate && worldToScreen(candidate, viewport)
  return (
    <div
      className="plan-overlay__tool-feedback"
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      {onCanvas ? (
        <svg className="plan-overlay__tool-feedback-canvas">
          {outline ? (
            <polygon
              className="plan-overlay__tool-outline"
              data-testid="plan-tool-outline"
              points={screenPoints(outline, viewport)}
            />
          ) : null}
          <Marks marks={marks} viewport={viewport} />
          {ghost ? <Ghost ghost={ghost} viewport={viewport} /> : null}
        </svg>
      ) : null}
      {candidateScreen ? <CandidateDot screen={candidateScreen} /> : null}
    </div>
  )
}
