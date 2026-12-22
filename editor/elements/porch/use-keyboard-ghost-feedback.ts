import { freeOpenEdgeSegments, type Point } from '../../../core'
import { useEditorSession } from '../../../bridge'
import type { ToolFeedback } from '../../tools/tool-feedback-context'
import { newFlightName } from './porch-flight-names'
import { porchStepsGhost } from './porch-steps-ghost'
import { porchStepsReadySentence } from './porch-tool-messages'
import { usePorchStepsCandidate } from './use-porch-steps-candidate'
import type { PorchOnFloor } from './use-selected-porch'

/** The ghost of the flight at a point the keyboard holds, with the marks and its sentence. */
export function useKeyboardGhostFeedback(): (selected: PorchOnFloor, point: Point) => ToolFeedback {
  const session = useEditorSession()
  const candidateAt = usePorchStepsCandidate()
  return (selected, point) => {
    const candidate = candidateAt(selected, point)
    const northBearing = session.getProject().site?.northBearing
    const flight = candidate?.kind === 'snapped' ? candidate.preview.flight : undefined
    return {
      announcement: porchStepsReadySentence(
        flight ? newFlightName(selected.porch, flight, northBearing) : '',
      ),
      marks: freeOpenEdgeSegments(selected.porch),
      candidate: point,
      ...(candidate && { ghost: porchStepsGhost(candidate) }),
    }
  }
}
