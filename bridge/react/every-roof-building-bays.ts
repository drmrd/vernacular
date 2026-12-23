import {
  bayFacets,
  createBay,
  facetFaceSpans,
  leftNormal,
  pathEnd,
  pathStart,
  pointAlong,
  shift,
  snapPointToDerivedGrid,
  wallPath,
  type Bay,
  type Point,
  type Wall,
} from '../../core'
import { FACE_INSET_MM, MAIN_OUTLINE } from './every-roof-building-plan'
import { closedWalls, HARNESS_WALL_THICKNESS_MM } from './harness-wall-runs'

// The bay windows of the `every-roof-building` scene, and the corners their roofs stand on.

/** The walls of the main block start at its front left corner and run counterclockwise. */
export const MAIN_GROUND_WALLS = closedWalls(MAIN_OUTLINE, 'main')
export const MAIN_UPPER_WALLS = closedWalls(MAIN_OUTLINE, 'upper')
export const FRONT_WALL_ID = 'main-0'
const BACK_WALL_ID = 'main-2'
const UPPER_WEST_WALL_ID = 'upper-3'

/** Outside a counterclockwise wall is its negative side. */
const OUTSIDE = 'negative'

const BAY_ALONG_FRONT_WALL_MM = 1500
const BOW_ALONG_BACK_WALL_MM = 2300
const ORIEL_ALONG_WEST_WALL_MM = 5200

export const CANTED_BAY = createBay({
  id: 'canted-bay',
  hostWallId: FRONT_WALL_ID,
  position: BAY_ALONG_FRONT_WALL_MM,
  side: OUTSIDE,
})

export const BOW_WINDOW = createBay({
  id: 'bow-window',
  type: 'bow-window',
  hostWallId: BACK_WALL_ID,
  position: BOW_ALONG_BACK_WALL_MM,
  side: OUTSIDE,
})

export const ORIEL = createBay({
  id: 'oriel',
  type: 'canted-bay',
  preset: 'oriel',
  hostWallId: UPPER_WEST_WALL_ID,
  position: ORIEL_ALONG_WEST_WALL_MM,
  side: OUTSIDE,
})

function outsideOf(line: Pick<Wall, 'start' | 'end'>, along: number): Point {
  const path = wallPath(line)
  const towardInside = leftNormal(pathStart(path), pathEnd(path))
  return snapPointToDerivedGrid(shift(pointAlong(path, along), towardInside, -FACE_INSET_MM))
}

/**
 * The corners of the outer faces of a bay, from the start of its wall on, rounded as the snapping of
 * the plan rounds them. The last side of an outline through them runs along the wall.
 */
export function outerCornersOf(bay: Bay): Point[] {
  const hostWall = [...MAIN_GROUND_WALLS, ...MAIN_UPPER_WALLS].find(
    ({ id }) => id === bay.hostWallId,
  )
  if (hostWall === undefined) throw new Error(`Bay ${bay.id} stands on no wall of the main block`)
  const facets = bayFacets(bay, hostWall)
  const spans = facetFaceSpans(bay, HARNESS_WALL_THICKNESS_MM, 'outer')
  const starts = facets.map((facet, index) => outsideOf(facet, spans[index]!.start))
  return [...starts, outsideOf(facets.at(-1)!, spans.at(-1)!.end)]
}
