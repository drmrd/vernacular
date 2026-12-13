import { rotatePoint } from '../geometry/point'
import type { Point } from '../model/types'
import type { StairSceneNode } from './scene-graph'

/** Offset `stair.position` by `acrossMm` along +x and `alongMm` along +y, then rotate the result about the stair position by `stair.rotation`. */
export function stairFootprintPoint(
  stair: StairSceneNode,
  acrossMm: number,
  alongMm: number,
): Point {
  const local = { x: stair.position.x + acrossMm, y: stair.position.y + alongMm }
  return rotatePoint(local, stair.position, stair.rotation)
}

/**
 * The four footprint corners in world space, matching `stairWellPolygon`'s
 * min-corner convention: across runs 0 (left edge at the stair position) to
 * `width`, length runs 0 to `length`, each corner rotated about the stair
 * position.
 */
export function stairFootprintCorners(
  stair: StairSceneNode,
): readonly [Point, Point, Point, Point] {
  return [
    stairFootprintPoint(stair, 0, 0),
    stairFootprintPoint(stair, stair.width, 0),
    stairFootprintPoint(stair, stair.width, stair.length),
    stairFootprintPoint(stair, 0, stair.length),
  ]
}
