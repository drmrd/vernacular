import {
  areasNoLongerDrawn,
  facetsLosingPaint,
  setBayTypeAtFace,
  type BaySceneNode,
  type Project,
} from '../../../core'
import type { PressRefusal } from '../use-press-refusal'
import { useBayMeasureFace } from './bay-measure-face-store'
import { useMessageOfOneChange } from './use-message-of-one-change'

/** What the change of the type takes from the drawing, or an empty text for nothing. */
function lossMessage({ facets, areas }: { facets: number; areas: number }): string {
  const losses: string[] = []
  if (facets > 0)
    losses.push(`The paint of ${facets} ${facets === 1 ? 'facet' : 'facets'} was removed`)
  if (areas > 0)
    losses.push(`${areas} finish ${areas === 1 ? 'area is' : 'areas are'} no longer drawn`)
  return losses.length > 0 ? `${losses.join(' and ')} because the bay has fewer facets now.` : ''
}

export function useBayTypeChange(
  { node, project }: { node: BaySceneNode; project: Readonly<Project> },
  press: PressRefusal['press'],
) {
  const { values: bay, floorId } = node
  const face = useBayMeasureFace()
  const { message, say } = useMessageOfOneChange([bay])
  const choose = (type: string) => {
    // Counted before the command, because the project can be the live document.
    const loss = lossMessage({
      facets: facetsLosingPaint(project, bay, type),
      areas: areasNoLongerDrawn(project, bay, type),
    })
    press(setBayTypeAtFace(floorId, bay.id, { type, face }), { onApplied: () => say(loss) })
  }
  return { notice: message, choose }
}
