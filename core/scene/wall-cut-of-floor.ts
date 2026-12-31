import { dot, subtract, unit } from '../geometry/vector'
import type { WallFaceGap } from '../geometry/wall-face'
import { pathEnd, pathStart } from '../geometry/wall-path'
import type { Point } from '../model/types'
import { edgeCarriesWall } from '../topology/opening-edge'
import { cutWalls, type WallCut } from '../topology/wall-cut'
import { buildWallGraph, type PlanarGraph } from '../topology/wall-graph'
import { effectiveWallThickness } from './construction-profile'
import { openingPlanEnds } from './opening-span-ends'
import type { OpeningSceneNode, SceneGraph, WallSceneNode } from './scene-graph'
import { rawWallId } from './wall-id'

/**
 * A wall run that openings are projected onto: its centerline endpoints and the raw
 * wall id an opening names as its host.
 */
export interface HostWallRun {
  start: Point
  end: Point
  /** The raw wall id, without the scene-node prefix, which is what `hostWallId` carries. */
  wallId: string
  covers?: readonly string[]
}

/**
 * The clear spans the openings hosted by `run`'s wall cut out of it, as centerline
 * distances measured from `run.start`.
 *
 * The distances come back unclamped. `solidSpans` clamps them to the run being cut
 * and drops the zero-length result, so an opening sitting on another sub-edge of a
 * wall a tee has split falls out on its own and no caller has to work out which
 * sub-edge hosts which opening. A run with no length has no distances;
 * `wallFaceGeometry` draws nothing for it and reads none.
 */
export function openingSpansAlong(
  run: HostWallRun,
  openings: readonly OpeningSceneNode[],
): WallFaceGap[] {
  const along = unit(subtract(run.end, run.start))
  return openings
    .filter((opening) => edgeCarriesWall(run, opening.hostWallId))
    .map((opening) => {
      const jambs = openingPlanEnds(opening)
      return {
        from: dot(subtract(jambs.start, run.start), along),
        to: dot(subtract(jambs.end, run.start), along),
      }
    })
}

/** The wall graph of one floor, and for each of its edges the thickness from the construction profile. */
export function floorWallGraph(walls: readonly WallSceneNode[]): {
  graph: PlanarGraph
  thicknessByEdge: number[]
} {
  const graph = buildWallGraph(
    walls.map((wall) => ({
      id: rawWallId(wall),
      start: pathStart(wall.path),
      end: pathEnd(wall.path),
      thickness: wall.thickness,
      openStretches: wall.openStretches,
    })),
  )
  const thickness = new Map(walls.map((wall) => [rawWallId(wall), effectiveWallThickness(wall)]))
  return {
    graph,
    thicknessByEdge: graph.edges.map((edge) => thickness.get(edge.wallId) as number),
  }
}

/**
 * The cut of the walls of one floor, with thickness from the construction profile, open
 * stretches of bays, and overlapping walls as on the plan.
 */
export function cutWallsOfFloor(
  walls: readonly WallSceneNode[],
  openings: readonly OpeningSceneNode[],
): WallCut {
  const { graph, thicknessByEdge } = floorWallGraph(walls)
  const runs = graph.edges.map((edge) => ({
    ...edge,
    start: graph.vertices[edge.a] as Point,
    end: graph.vertices[edge.b] as Point,
  }))
  return cutWalls({
    graph,
    thicknessByEdge,
    gapsByEdge: runs.map((run) => openingSpansAlong(run, openings)),
  })
}

/** The cut material of the walls of one floor. */
export interface FloorWallCut {
  readonly floorId: string
  readonly solid: WallCut['solid']
}

/** The wall cut of each floor that has walls, in the order of the graph. */
export function wallCutsByFloor({ walls, openings }: SceneGraph): FloorWallCut[] {
  const floorIds = [...new Set(walls.map((wall) => wall.floorId))]
  return floorIds.map((floorId) => {
    const onFloor = (node: { floorId: string }): boolean => node.floorId === floorId
    const { solid } = cutWallsOfFloor(walls.filter(onFloor), openings.filter(onFloor))
    return { floorId, solid }
  })
}
