import { distance } from '../geometry/point'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { WallNetwork } from './wall-network'

/** A pointer point within JOIN_DISTANCE_MM of a junction becomes that junction, else it is returned unchanged. */
export function joinPointerPoint(point: Point, network: WallNetwork): Point {
  return (
    network.junctions.find((junction) => distance(point, junction) <= JOIN_DISTANCE_MM) ?? point
  )
}
