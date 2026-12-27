import type { BayGrounds } from '../bay/bay-ground'
import { convexParts } from '../geometry/convex-parts'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import type { Point } from '../model/types'

/** Convex, counterclockwise parts that tile the outline once, less the bays that reach it. */
export function partsOutsideBays(outline: Point[], bayGrounds: BayGrounds): Point[][] {
  return convexParts(outline).flatMap((part) => subtractConvexPolygons(part, bayGrounds))
}
