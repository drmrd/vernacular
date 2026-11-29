import { dimensionGeometry, pathEnd, pathStart, polygonCentroid, wallPath } from '../../core'
import type {
  DimensionSceneNode,
  OpeningSceneNode,
  Point,
  RoomSceneNode,
  WallSceneNode,
} from '../../core'
import { midpoint } from './geometry'

export type SelectableSceneNode =
  | WallSceneNode
  | RoomSceneNode
  | OpeningSceneNode
  | DimensionSceneNode

/** The world-space point the overlay proxy and tooltip anchor to. */
export function entityAnchor(node: SelectableSceneNode): Point {
  switch (node.kind) {
    case 'wall': {
      const path = wallPath(node)
      return midpoint(pathStart(path), pathEnd(path))
    }
    case 'opening':
      return node.center
    case 'dimension': {
      const geometry = dimensionGeometry(node.start, node.end, node.offset)
      return midpoint(geometry.lineStart, geometry.lineEnd)
    }
    case 'room':
      return polygonCentroid(node.polygon)
  }
}
