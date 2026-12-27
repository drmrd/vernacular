import type { OpeningOrientation } from '../model/types'
import type { OpeningSceneNode, RoomSceneNode } from './scene-graph'
import { roomSidesAt } from './wall-room-sides'

/**
 * The side of an opening's wall, as a sign of the opening's `normal`, that has a room along it at
 * the opening's center: roomSidesAt({ point: node.center, normal: node.normal, floorId:
 * node.floorId }, rooms) when that is 'positive' or 'negative', and undefined when it is 'both'
 * (a wall between two rooms there) or 'neither' (no room along the wall there). It is the rule
 * exteriorWalls uses (ADR-0218): a derived opening has a room side exactly when its center lies on
 * an exterior run of its host wall.
 *
 * The side is read at the opening, not for the whole wall, because one long wall can bound a room
 * along only part of its length.
 *
 * `_rawWallThickness` is not read: the rule depends on no thickness and no construction profile.
 * The parameter stays only because callers in bridge/ still pass it; a follow-up removes it.
 */
export function openingRoomSide(
  node: OpeningSceneNode,
  rooms: readonly RoomSceneNode[],
  _rawWallThickness?: number,
): OpeningOrientation['facing'] | undefined {
  void _rawWallThickness
  const sides = roomSidesAt(
    { point: node.center, normal: node.normal, floorId: node.floorId },
    rooms,
  )
  return sides === 'positive' || sides === 'negative' ? sides : undefined
}

/**
 * The side of its wall, as a sign of the opening's `normal`, that the inside of an opening is on:
 * its room side, and the side it faces where it has none (ADR-0310, decision 5).
 */
export function insideOfOpening(
  node: Pick<OpeningSceneNode, 'roomSide' | 'orientation'>,
): OpeningOrientation['facing'] {
  return node.roomSide ?? node.orientation.facing
}

/**
 * The node with `roomSide` set from openingRoomSide, or the node without it when undefined.
 * `_rawWallThickness` is not read; it stays only because callers in bridge/ still pass it, and a
 * follow-up removes it.
 */
export function withRoomSide(
  node: OpeningSceneNode,
  rooms: readonly RoomSceneNode[],
  _rawWallThickness?: number,
): OpeningSceneNode {
  void _rawWallThickness
  const roomSide = openingRoomSide(node, rooms)
  return roomSide === undefined ? node : { ...node, roomSide }
}
