import { facetsLosingPaint, setBayType, type BaySceneNode, type Project } from '../../../core'
import type { PressRefusal } from '../use-press-refusal'
import { useMessageOfOneChange } from './use-message-of-one-change'

function removedPaintMessage(facets: number): string {
  const noun = facets === 1 ? 'facet' : 'facets'
  return `The paint of ${facets} ${noun} was removed because the bay has fewer facets now.`
}

export function useBayTypeChange(
  { node, project }: { node: BaySceneNode; project: Readonly<Project> },
  press: PressRefusal['press'],
) {
  const { values: bay, floorId } = node
  const { message, say } = useMessageOfOneChange([bay])
  const choose = (type: string) => {
    // Counted before the command, because the project can be the live document.
    const facets = facetsLosingPaint(project, bay, type)
    const onApplied = () => {
      if (facets > 0) say(removedPaintMessage(facets))
    }
    press(setBayType(floorId, bay.id, type), { onApplied })
  }
  return { notice: message, choose }
}
