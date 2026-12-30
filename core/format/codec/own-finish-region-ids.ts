import type { Project } from '../../model/types'
import { copiedIdsOf, separateRepeats } from './free-id'
import { REGION_PAINT_KEYS, paintedIds, withPaintOfCopies } from './painted-ids'
import { regionIdsInUse } from './region-ids-in-use'

/**
 * Gives each finish region that repeats the id of an earlier one an id of its own, since a command
 * names a region by its id alone and the finish is stored under that id. The first region keeps the
 * id, and each repeat keeps its place in the list and the finish that it showed. The new ids follow
 * from the document, so each read of one file gives the same ids.
 */
export function withOwnFinishRegionIds(project: Project): Project {
  const { paint, finishRegions = [] } = project
  const taken = regionIdsInUse(finishRegions, paintedIds(paint, REGION_PAINT_KEYS))
  const { items: regions, repeated } = separateRepeats(finishRegions, taken)
  if (repeated.length === 0) return project
  const copies = copiedIdsOf(repeated)
  return withPaintOfCopies({ ...project, finishRegions: regions }, copies, REGION_PAINT_KEYS)
}
