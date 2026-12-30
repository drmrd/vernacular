import { useCallback } from 'react'
import { freeOpenEdgeSegments, type Point, type PorchSteps } from '../../../core'
import { useEditorSession } from '../../../bridge'
import type { ToolFeedback } from '../../tools/tool-feedback-context'
import { newFlightName } from './porch-flight-names'
import { porchStepsGhost } from './porch-steps-ghost'
import { houseRefusalSentence, PORCH_STEPS_OUT_OF_REACH_SENTENCE } from './porch-tool-messages'
import { usePorchContext, usePorchStepsCandidate } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

/** What the keyboard says of a snapped ghost, given the name of its flight. */
export type SnappedGhostSentence = (name: string, flight: PorchSteps) => string

/**
 * The ghost of the flight at a point the keyboard holds, with the marks, and the sentence of a
 * snapped ghost, what of the house is in the way, or that no open side is within reach.
 */
export function useKeyboardGhostFeedback(): (
  selected: PorchOnFloor,
  point: Point,
  sentence: SnappedGhostSentence,
) => ToolFeedback {
  const session = useEditorSession()
  const candidateAt = usePorchStepsCandidate()
  const contextOf = usePorchContext()
  return useCallback(
    (selected, point, sentence) => {
      const candidate = candidateAt(selected, point)
      const context = contextOf(selected)
      const northBearing = session.getProject().site?.northBearing
      const flight = candidate?.kind === 'snapped' ? candidate.preview.flight : undefined
      return {
        announcement: flight
          ? sentence(newFlightName(selected.porch, flight, northBearing), flight)
          : (houseRefusalSentence(candidate, selected.porch, context) ??
            PORCH_STEPS_OUT_OF_REACH_SENTENCE),
        marks: freeOpenEdgeSegments(selected.porch, context),
        candidate: point,
        ...(candidate && { ghost: porchStepsGhost(candidate, context) }),
      }
    },
    [session, candidateAt, contextOf],
  )
}
