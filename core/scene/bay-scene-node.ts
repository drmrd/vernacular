import type { FacetWall } from '../bay/bay-expansion'
import { expandBays } from '../bay/bay-expansion'
import type { BayStretch } from '../bay/bay-span'
import { bayStretch } from '../bay/bay-span'
import type { ElementSceneNode } from '../elements/element-scene-node'
import {
  pathEnd,
  pathLength,
  pathStart,
  pointAlong,
  wallPath,
  type WallPath,
} from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Floor, Point, Wall } from '../model/types'
import { clampedOpeningPlacement } from '../topology/openings'
import { bayElementRef, bayNodeId, BAY_KIND_ID } from './bay-node-id'
import { effectiveWallThickness } from './construction-profile'

export interface BaySceneNode extends ElementSceneNode {
  /** `bay:<bayId>`. */
  id: string
  kind: typeof BAY_KIND_ID
  hostWallId: string
  /**
   * The corners of the projection at the centerlines, in facet order from the start of the host
   * wall. A bay that is set aside has the two ends of its span on the host wall.
   */
  outline: readonly Point[]
  /**
   * The stretch of the host wall the bay takes where it is drawn. A bay that is set aside has the
   * stretch nearest to its stored place that lies on the wall.
   */
  span: BayStretch
  /** The bay as it is stored. */
  values: Bay
  /** False for a bay that is set aside: nothing of it is built. */
  fits: boolean
  /** The effective thickness of the host wall. */
  hostThickness: number
}

/** What a bay node reads of where the bay stands. */
interface BayStanding {
  readonly hostWall: Wall
  readonly outline: readonly Point[]
  readonly span: BayStretch
  readonly fits: boolean
}

function nodeOf(floor: Floor, values: Bay, standing: BayStanding): BaySceneNode {
  const { hostWall, outline, span, fits } = standing
  return {
    id: bayNodeId(values.id),
    kind: BAY_KIND_ID,
    element: bayElementRef(values.id),
    floorId: floor.id,
    hostWallId: hostWall.id,
    outline,
    span,
    fits,
    values,
    hostThickness: effectiveWallThickness(hostWall),
  }
}

/** The corners of the facets, each facet ending where the next begins. */
function cornersOf(facets: readonly FacetWall[]): Point[] {
  const paths = facets.map(wallPath)
  return [pathStart(paths[0] as WallPath), ...paths.map(pathEnd)]
}

function setAsideStanding(bay: Bay, hostWall: Wall): BayStanding {
  const path = wallPath(hostWall)
  const span = bayStretch(clampedOpeningPlacement(bay.position, bay.width, pathLength(path)))
  const outline = [pointAlong(path, span.from), pointAlong(path, span.to)]
  return { hostWall, outline, span, fits: false }
}

/**
 * The node of each bay of a floor in the order of the record, and of the first bay of each id. A
 * bay with no host wall on the floor has none. A bay that is set aside has a node with no facets.
 */
export function baySceneNodes(floor: Floor): BaySceneNode[] {
  const { walls: facetWalls, placed } = expandBays(floor)
  const seen = new Set<string>()
  return (floor.bays ?? []).flatMap((values) => {
    if (seen.has(values.id)) return []
    seen.add(values.id)
    const placement = placed.find(({ bay }) => bay.id === values.id)
    const hostWall = placement?.hostWall ?? floor.walls.find(({ id }) => id === values.hostWallId)
    if (hostWall === undefined) return []
    const facets = facetWalls.filter(({ bayId }) => bayId === values.id)
    const standing: BayStanding =
      placement === undefined
        ? setAsideStanding(values, hostWall)
        : { hostWall, outline: cornersOf(facets), span: bayStretch(placement.bay), fits: true }
    return [nodeOf(floor, values, standing)]
  })
}
