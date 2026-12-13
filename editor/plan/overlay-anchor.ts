import { dimensionGeometry, pathEnd, pathStart, polygonCentroid } from '../../core'
import type {
  DimensionSceneNode,
  ElementKind,
  ElementSceneNode,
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

const SELECTABLE_KINDS: ReadonlySet<string> = new Set(['wall', 'room', 'opening', 'dimension'])

/** True for the kinds whose anchor and measure the overlay reads from their own geometry. */
export function isSelectableSceneNode(node: ElementSceneNode): node is SelectableSceneNode {
  return SELECTABLE_KINDS.has(node.kind)
}

/** The world-space point the overlay proxy and tooltip anchor to. */
export function entityAnchor(node: SelectableSceneNode): Point {
  switch (node.kind) {
    case 'wall': {
      const path = node.path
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

/** A wall, room, opening, or dimension keeps its own anchor; every other element anchors at the center of its bounds. */
export function elementAnchor(node: ElementSceneNode, kind: ElementKind): Point {
  if (isSelectableSceneNode(node)) {
    return entityAnchor(node)
  }
  const { min, max } = kind.bounds(node)
  return midpoint(min, max)
}
