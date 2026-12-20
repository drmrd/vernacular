import {
  chimneyTurnStops,
  nextTurnStop,
  type ChimneyPose,
  type TurnDirection,
  type Wall,
} from '../../../core'

/**
 * The rotation one press of R gives a stack: the next stop square to the walls around its center.
 * The tool's ghost and a placed stack both turn by it.
 */
export function rotationAfterTurn(
  walls: readonly Wall[],
  { position, rotation }: ChimneyPose,
  direction: TurnDirection,
): number {
  return nextTurnStop(rotation, chimneyTurnStops(walls, position), direction)
}
