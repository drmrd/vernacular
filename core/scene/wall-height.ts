import { DEFAULT_CEILING_HEIGHT_MM } from '../model/factories'
import type { OpeningSceneNode, WallSceneNode } from './scene-graph'

/** Single read point for a wall's height. Nodes from `deriveWallNode` always
 *  carry a height (the host floor's `defaultCeilingHeight`); the
 *  `DEFAULT_CEILING_HEIGHT_MM` fallback is deliberate defensive defaulting for
 *  hand-built `WallSceneNode` literals that omit it, not a dead branch. */
export function wallHeight(node: WallSceneNode): number {
  return node.height ?? DEFAULT_CEILING_HEIGHT_MM
}

/** The height of the walls of a story, before a roof cuts them: that of its highest wall. */
export function storyWallTopMm(walls: readonly WallSceneNode[]): number {
  return Math.max(...walls.map(wallHeight))
}

/** Top of the wall that hosts an opening, in millimeters above the floor. A hand-built node without
 *  `hostHeight` has no top to stop at. */
export function wallTopOf(node: OpeningSceneNode): number {
  return node.hostHeight ?? Infinity
}

/**
 * Millimeters from the sill up to the head, or to the top of the wall where that is lower. Zero or
 * less when the sill is at or above the top of the wall.
 */
export function heightBelowWallTop(node: OpeningSceneNode): number {
  return Math.min(node.height, wallTopOf(node) - node.sillHeight)
}
