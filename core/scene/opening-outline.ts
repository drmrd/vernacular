import { shift } from '../geometry/vector'
import type { Point } from '../model/types'
import type { OpeningFillExtent } from './opening-fill'
import type { OpeningSceneNode } from './scene-graph'

/**
 * The outline of what stands out from a face of the wall of an opening, as four points: at the
 * face at one end, out to the front, along to the other end, and back to the face. It is open at
 * the face. `along` runs from the center of the opening; `faceMm` and `frontMm` run from the
 * centerline of the wall along the normal of the opening.
 */
export function outlineFromFace(
  node: OpeningSceneNode,
  along: OpeningFillExtent,
  { faceMm, frontMm }: { faceMm: number; frontMm: number },
): Point[] {
  const cornerAt = (alongMm: number, acrossMm: number): Point =>
    shift(shift(node.center, node.along, alongMm), node.normal, acrossMm)
  return [
    cornerAt(along.min, faceMm),
    cornerAt(along.min, frontMm),
    cornerAt(along.max, frontMm),
    cornerAt(along.max, faceMm),
  ]
}
