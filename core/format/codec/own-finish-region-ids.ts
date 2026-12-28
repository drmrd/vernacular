import type { FinishRegion } from '../../model/finish-regions'
import type { Project } from '../../model/types'
import { takeFreeIdFrom } from './free-id'
import { REGION_PAINT_KEYS, paintedIds, withPaintOfCopies, type CopiedId } from './painted-ids'

/**
 * Gives each finish region that repeats the id of an earlier one an id of its own, since a command
 * names a region by its id alone and the finish is stored under that id. The first region keeps the
 * id, and each repeat keeps its place in the list and the finish that it showed. The new ids follow
 * from the document, so each read of one file gives the same ids.
 */
export function withOwnFinishRegionIds(project: Project): Project {
  const { paint, finishRegions = [] } = project
  const { regions, copies } = separateRegions(finishRegions, paintedIds(paint, REGION_PAINT_KEYS))
  if (copies.length === 0) return project
  return withPaintOfCopies({ ...project, finishRegions: regions }, copies, REGION_PAINT_KEYS)
}

function separateRegions(
  regions: readonly FinishRegion[],
  paintedRegionIds: readonly string[],
): { readonly regions: FinishRegion[]; readonly copies: readonly CopiedId[] } {
  const taken = new Set<string | undefined>([...regions.map(({ id }) => id), ...paintedRegionIds])
  const seen = new Set<string>()
  const copies: CopiedId[] = []
  const separated = regions.map((region): FinishRegion => {
    if (!seen.has(region.id)) {
      seen.add(region.id)
      return region
    }
    const copyId = takeFreeIdFrom(region.id, taken)
    copies.push({ originalId: region.id, copyId })
    return { ...region, id: copyId }
  })
  return { regions: separated, copies }
}
