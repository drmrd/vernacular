import { distance } from '../geometry/point'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { WallNetwork } from './wall-network'

/** A pointer point within JOIN_DISTANCE_MM of a junction becomes the nearest such junction, else it is returned unchanged. */
export function joinPointerPoint(point: Point, network: WallNetwork): Point {
  let nearest: Point | undefined
  for (const junction of network.junctions) {
    const gap = distance(point, junction)
    if (gap <= JOIN_DISTANCE_MM && (nearest === undefined || gap < distance(point, nearest))) {
      nearest = junction
    }
  }
  return nearest === undefined ? point : { x: nearest.x, y: nearest.y }
}
