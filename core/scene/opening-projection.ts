import { negate, shift } from '../geometry/vector'
import type { Opening, Point } from '../model/types'
import { builtinElementTypes } from '../registries/element-types'
import { getEntry } from '../registries/registry'
import type { OpeningSceneNode } from './scene-graph'
import { insideOfOpening } from './opening-room-side'

/**
 * How far an opening stands out from the outer face of its wall: the stored projection, else the
 * default of its type. Undefined for a type that does not project, whatever is stored.
 */
export function openingProjection(
  opening: Pick<Opening, 'type' | 'projection'>,
): number | undefined {
  const defaultProjection = getEntry(builtinElementTypes, opening.type)?.opening?.defaultProjection
  if (defaultProjection === undefined) return undefined
  return opening.projection ?? defaultProjection
}

/**
 * The outline of the box an opening stands out in, from the outer face at one jamb, out across the
 * front, and back to the outer face at the other jamb. Empty for an opening that does not project.
 * The outer face is the one away from the room, or away from the facing side when no room tells.
 */
export function openingProjectionBox(node: OpeningSceneNode): Point[] {
  if (node.projection === undefined) return []
  const inside = insideOfOpening(node)
  const outward = inside === 'positive' ? negate(node.normal) : node.normal
  const faceCenter = shift(node.center, outward, node.hostThickness / 2)
  const frontCenter = shift(faceCenter, outward, node.projection)
  const halfWidth = node.width / 2
  return [
    shift(faceCenter, node.along, -halfWidth),
    shift(frontCenter, node.along, -halfWidth),
    shift(frontCenter, node.along, halfWidth),
    shift(faceCenter, node.along, halfWidth),
  ]
}
