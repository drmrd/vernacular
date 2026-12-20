import type { Opening, Wall } from '../model/types'
import type { OpenStretch } from '../topology/open-stretches'
import { bayFacets } from './bay-facets'
import { type BayFloor, placeBays, type PlacedBay } from './bay-placement'
import { bayStretch } from './bay-span'
import { bayWindows } from './bay-windows'

/** A facet of a bay as a wall of its floor. */
export interface FacetWall extends Wall {
  readonly hostWallId: string
  readonly bayId: string
}

/** What the bays of a floor add to its drawn walls and openings (ADR-0280). */
export interface BayExpansion {
  readonly walls: readonly FacetWall[]
  readonly windows: readonly Opening[]
  /** By the id of the host wall. */
  readonly openStretches: ReadonlyMap<string, readonly OpenStretch[]>
  readonly setAsideBayIds: readonly string[]
}

const NO_BAYS: BayExpansion = {
  walls: [],
  windows: [],
  openStretches: new Map(),
  setAsideBayIds: [],
}

/** The thickness of the facets. A thickness of the bay itself replaces the profile of the host. */
function facetConstruction({
  bay,
  hostWall,
}: PlacedBay): Pick<Wall, 'thickness' | 'constructionProfile'> {
  if (bay.wallThickness !== undefined) return { thickness: bay.wallThickness }
  const { thickness, constructionProfile } = hostWall
  return constructionProfile === undefined ? { thickness } : { thickness, constructionProfile }
}

function facetWalls(placement: PlacedBay): FacetWall[] {
  const { bay, hostWall } = placement
  return bayFacets(bay, hostWall).map(({ id, start, end }) => ({
    id,
    start,
    end,
    ...facetConstruction(placement),
    hostWallId: hostWall.id,
    bayId: bay.id,
  }))
}

function openStretchesByWall(placed: readonly PlacedBay[]): Map<string, OpenStretch[]> {
  const byWall = new Map<string, OpenStretch[]>()
  for (const { bay, hostWall } of placed) {
    const { headHeight } = bay
    const stretch = { ...bayStretch(bay), ...(headHeight !== undefined && { headHeight }) }
    byWall.set(hostWall.id, [...(byWall.get(hostWall.id) ?? []), stretch])
  }
  return byWall
}

/** The facet walls, the windows, and the open stretches of host wall that the bays of a floor give. */
export function expandBays(floor: BayFloor): BayExpansion {
  if (floor.bays === undefined || floor.bays.length === 0) return NO_BAYS
  const { placed, setAsideBayIds } = placeBays(floor)
  return {
    walls: placed.flatMap(facetWalls),
    windows: bayWindows(placed),
    openStretches: openStretchesByWall(placed),
    setAsideBayIds,
  }
}
