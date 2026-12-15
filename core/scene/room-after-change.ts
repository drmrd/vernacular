import type { ElementRef } from '../elements/element-ref'
import { roomIdFromFaces } from '../topology/room-ids'
import { roomElementOf, roomIdOfElement } from '../topology/room-key'
import type { PlanRoom } from '../topology/wall-face-records'
import type { SceneGraph } from './scene-graph'

function roomsOfGraph(graph: SceneGraph): PlanRoom[] {
  return (graph.planGeometry ?? []).flatMap((geometry) => geometry.rooms)
}

/**
 * The room of `next` that `room` names in `previous`: the room bounded by the same wall faces.
 * A room's id changes when its record comes or goes; its faces do not.
 */
export function roomAfterChange(
  previous: SceneGraph,
  next: SceneGraph,
  room: ElementRef,
): ElementRef | undefined {
  const before = roomsOfGraph(previous).find((candidate) => candidate.id === roomIdOfElement(room))
  if (before === undefined) return undefined
  const faces = roomIdFromFaces(before.faces)
  const after = roomsOfGraph(next).find((candidate) => roomIdFromFaces(candidate.faces) === faces)
  return after === undefined ? undefined : roomElementOf(after.id)
}
