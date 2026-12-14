import type { ElementKind, ElementSceneNode, Point } from '../../core'
import { midpoint } from './geometry'

/** The center of the bounds of the node, where a proxy sits when the entry of its kind gives no anchor. */
export function boundsCenter(node: ElementSceneNode, kind: ElementKind): Point {
  const { min, max } = kind.bounds(node)
  return midpoint(min, max)
}
