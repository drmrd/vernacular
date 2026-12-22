import { withoutUnsetKeys } from '../elements/project-slices'
import { SURFACE_KEY_SEPARATOR, surfaceKeyOwnerId, withoutPaintKeys } from '../model/paint'
import type { Floor, Project } from '../model/types'
import { facetLengths } from './bay-facets'

/** The wall id of a facet of a bay, `bay:<bayId>:facet:<index>`, read back into its parts. */
const FACET_WALL_ID = /^bay:(.+):facet:(\d+)$/

/** The bay and the index of the facet whose face `key` paints, or undefined for any other key. */
function paintedFacet(key: string): { bayId: string; index: number } | undefined {
  if (key.split(SURFACE_KEY_SEPARATOR)[0] !== 'wall-face') return undefined
  const match = FACET_WALL_ID.exec(surfaceKeyOwnerId(key))
  if (match === null) return undefined
  return { bayId: match[1] as string, index: Number(match[2]) }
}

/** How many facets each bay on `floors` has, by bay id. */
function facetCounts(floors: readonly Floor[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const bay of floors.flatMap((floor) => floor.bays ?? [])) {
    counts.set(bay.id, Math.max(counts.get(bay.id) ?? 0, facetLengths(bay).length))
  }
  return counts
}

/**
 * Whether a paint key paints a face of a facet that does not exist on `after`, of a bay that
 * stood on `before`: a facet of a bay that is gone, or past the facet count of the bay now. The
 * keys of every other bay stay.
 */
export function isPaintOfLostFacet(
  before: readonly Floor[],
  after: readonly Floor[],
): (key: string) => boolean {
  const had = facetCounts(before)
  const has = facetCounts(after)
  return (key) => {
    const facet = paintedFacet(key)
    return facet !== undefined && had.has(facet.bayId) && facet.index >= (has.get(facet.bayId) ?? 0)
  }
}

/** `after` without the paint of the facets that it lost from `before` (see {@link isPaintOfLostFacet}). */
export function withoutPaintOfLostFacets(before: Project, after: Project): Project {
  const paint = withoutPaintKeys(after.paint, isPaintOfLostFacet(before.floors, after.floors))
  if (paint === after.paint) return after
  return withoutUnsetKeys<Project>({ ...after, paint })
}
