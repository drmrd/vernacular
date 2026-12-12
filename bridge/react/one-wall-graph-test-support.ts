import { linePath, type SceneGraph, type SceneNode, type WallSceneNode } from '../../core'
import { emptySceneGraph } from '../../core/scene/scene-graph-test-fixtures'
import { sceneNode } from '../../core/scene/scene-node-test-support'

export const ONE_WALL_LENGTH_MM = 2000
export const ONE_WALL_THICKNESS_MM = 120
export const ONE_WALL_HEIGHT_MM = 2400

const FLOOR_NODE_PREFIX = 'floor:'

/** The ground floor node every one-wall fixture stands on unless a test passes its own. */
export const groundFloorNode = (): SceneNode => ({
  id: 'floor:g',
  kind: 'floor',
  name: 'Ground',
  elevation: 0,
})

/** A scene graph holding only the ground floor node: no walls, rooms, or furniture. */
export const groundFloorGraph = (): SceneGraph => ({
  ...emptySceneGraph(),
  nodes: [groundFloorNode()],
})

interface OneWallOptions {
  /** The wall's node id; defaults to `wall:<floorId>1`. */
  id?: string
  length?: number
  /** A wall node to reuse as-is, modelling an unchanged element; id and length are then ignored. */
  wall?: WallSceneNode
}

/** A fresh wall node on the floor the given floor node stands for. */
export function oneWallNode(
  floorNode: SceneNode,
  { id, length = ONE_WALL_LENGTH_MM }: OneWallOptions = {},
): WallSceneNode {
  const floorId = floorNode.id.slice(FLOOR_NODE_PREFIX.length)
  return sceneNode<WallSceneNode>({
    id: id ?? `wall:${floorId}1`,
    kind: 'wall',
    floorId,
    path: linePath({ x: 0, y: 0 }, { x: length, y: 0 }),
    thickness: ONE_WALL_THICKNESS_MM,
    height: ONE_WALL_HEIGHT_MM,
  })
}

/**
 * A one-floor, one-wall graph on the given floor node. Passing the same floor node and wall
 * node objects models an unchanged floor (as the scene graph deriver keeps the node object of
 * an unchanged element); a fresh object models an edit.
 */
export function oneWallGraph(
  floorNode: SceneNode = groundFloorNode(),
  options: OneWallOptions = {},
): SceneGraph {
  return {
    ...emptySceneGraph(),
    nodes: [floorNode],
    walls: [options.wall ?? oneWallNode(floorNode, options)],
  }
}
