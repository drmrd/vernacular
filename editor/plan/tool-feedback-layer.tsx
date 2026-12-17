import type { ReactElement } from 'react'
import type { Point } from '../../core'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { worldToScreen, type Viewport } from './viewport'

function screenPoints(points: readonly Point[], viewport: Viewport): string {
  return points
    .map((point) => {
      const screen = worldToScreen(point, viewport)
      return `${screen.x},${screen.y}`
    })
    .join(' ')
}

/**
 * The outline and the candidate point a registered tool shows over the plan. It is
 * decoration for pointer users, so it is hidden from assistive technology (the tool's
 * announcement carries the meaning) and takes no pointer events. It renders nothing
 * when the tool shows neither.
 */
export function ToolFeedbackLayer({ viewport }: { viewport: Viewport }): ReactElement | null {
  const { outline, candidate } = useToolFeedback().feedback
  if (outline === undefined && candidate === undefined) {
    return null
  }
  const candidateScreen = candidate && worldToScreen(candidate, viewport)
  return (
    <div
      className="plan-overlay__tool-feedback"
      aria-hidden="true"
      style={{ pointerEvents: 'none' }}
    >
      {outline ? (
        <svg className="plan-overlay__tool-feedback-canvas">
          <polygon
            className="plan-overlay__tool-outline"
            data-testid="plan-tool-outline"
            points={screenPoints(outline, viewport)}
          />
        </svg>
      ) : null}
      {candidateScreen ? (
        <div
          className="plan-overlay__candidate"
          data-testid="plan-authoring-candidate"
          style={{ position: 'absolute', left: candidateScreen.x, top: candidateScreen.y }}
        />
      ) : null}
    </div>
  )
}
