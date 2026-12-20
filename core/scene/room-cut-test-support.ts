import { pointInPolygon } from '../geometry/polygon'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Chimney, Floor, Point, Project, Wall } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

export const WALL_THICKNESS_MM = 114

export interface Size {
  readonly width: number
  readonly depth: number
}

/** Four walls that close a rectangle with its minimum corner at `min`, with ids `<prefix>-0` to `<prefix>-3`. */
export function rectangleWalls(prefix: string, min: Point, size: Size): Wall[] {
  const { width, depth } = size
  const corners: Point[] = [
    min,
    { x: min.x + width, y: min.y },
    { x: min.x + width, y: min.y + depth },
    { x: min.x, y: min.y + depth },
  ]
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `${prefix}-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

export function projectOf(floors: readonly Floor[], chimneys: readonly Chimney[] = []): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [...floors]
  project.chimneys = [...chimneys]
  return project
}

export function floorWithWalls(id: string, elevation: number, walls: Wall[]): Floor {
  return createFloor(id, { id, elevation, walls })
}

/** The room of the floor whose wall-centerline outline holds `inside`. */
export function roomAt(graph: SceneGraph, floorId: string, inside: Point): RoomSceneNode {
  const room = graph.rooms.find(
    (candidate) => candidate.floorId === floorId && pointInPolygon(inside, candidate.polygon),
  )
  if (room === undefined) {
    throw new Error(`no room on ${floorId} holds (${inside.x}, ${inside.y})`)
  }
  return room
}

export interface NamedGraph {
  readonly name: string
  readonly graph: SceneGraph
}

/** The graph of a project from the pure projection and from a fresh memoized deriver. */
export function graphsOf(project: Project): NamedGraph[] {
  return [
    { name: 'deriveSceneGraph', graph: deriveSceneGraph(project) },
    { name: 'createSceneGraphDeriver', graph: createSceneGraphDeriver()(project) },
  ]
}
