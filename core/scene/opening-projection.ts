import type { Opening, Point } from '../model/types'
import { builtinElementTypes } from '../registries/element-types'
import { getEntry } from '../registries/registry'
import { outlineFromFace } from './opening-outline'
import { insideOfOpening } from './opening-room-side'
import type { OpeningSceneNode } from './scene-graph'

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
  const outward = insideOfOpening(node) === 'positive' ? -1 : 1
  const halfWidth = node.width / 2
  const face = node.hostThickness / 2
  return outlineFromFace(
    node,
    { min: -halfWidth, max: halfWidth },
    { faceMm: outward * face, frontMm: outward * (face + node.projection) },
  )
}
