import { pathLength, subPath, wallPath } from '../geometry/wall-path'
import type { Opening } from '../model/types'
import { effectiveWallThickness } from '../scene/construction-profile'
import { overlappingEndpoints } from '../topology/overlapping-endpoints'
import { type BayFacetLine, bayFacets } from './bay-facets'
import type { PlacedBay } from './bay-placement'
import { facetClearSpan, fittedWindow } from './bay-window-rules'

interface GlazedFacet {
  readonly facet: BayFacetLine
  readonly window: Opening
}

/** The facets of a bay whose window setting fits, each with its window. */
function glazedFacets({ bay, hostWall }: PlacedBay): GlazedFacet[] {
  return bayFacets(bay, hostWall).flatMap((facet) => {
    const setting = bay.facets?.[facet.index]?.window
    if (setting === undefined) return []
    const length = pathLength(wallPath(facet))
    const hosted = { bay, hostThickness: effectiveWallThickness(hostWall) }
    const fitted = fittedWindow(setting, facetClearSpan(hosted, facet.index, length))
    if (fitted === undefined) return []
    const window: Opening = {
      id: `bay:${bay.id}:window:${facet.index}`,
      type: setting.type,
      hostWallId: facet.id,
      ...fitted,
      height: setting.height,
      sillHeight: setting.sillHeight,
      orientation: { hinge: 'start', facing: bay.side },
    }
    return [{ facet, window }]
  })
}

function standsOnFacet({ facet, window }: GlazedFacet, other: BayFacetLine): boolean {
  const from = window.position - window.width / 2
  return (
    overlappingEndpoints(other, subPath(wallPath(facet), from, from + window.width)) !== undefined
  )
}

/**
 * The windows of the bays of a floor. Two bays that touch can share a side wall, and the window of
 * the earlier bay then keeps it.
 */
export function bayWindows(placed: readonly PlacedBay[]): Opening[] {
  const glazed: GlazedFacet[] = []
  for (const placement of placed) {
    const clear = glazedFacets(placement).filter(
      (candidate) => !glazed.some((earlier) => standsOnFacet(candidate, earlier.facet)),
    )
    glazed.push(...clear)
  }
  return glazed.map(({ window }) => window)
}
