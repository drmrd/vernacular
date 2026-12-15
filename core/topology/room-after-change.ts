import type { ElementRef } from '../elements/element-ref'
import type { Project } from '../model/types'
import { deriveFloorPlanGeometry } from './floor-plan-geometry'
import { roomIdFromFaces } from './room-ids'
import { ROOM_ID_PREFIX } from './room-key'
import type { PlanRoom } from './wall-face-records'

function planRoomsOf(project: Readonly<Project>): PlanRoom[] {
  return project.floors.flatMap(
    (floor) => deriveFloorPlanGeometry(floor, { records: project.roomRecords ?? [] }).rooms,
  )
}

/**
 * The room of `next` that `room` names in `previous`: the room bounded by the same wall faces.
 * A room's id changes when its record comes or goes; its faces do not.
 */
export function roomAfterChange(
  previous: Readonly<Project>,
  next: Readonly<Project>,
  room: ElementRef,
): ElementRef | undefined {
  const before = planRoomsOf(previous).find(
    (candidate) => candidate.id === ROOM_ID_PREFIX + room.id,
  )
  if (before === undefined) return undefined
  const faces = roomIdFromFaces(before.faces)
  const after = planRoomsOf(next).find((candidate) => roomIdFromFaces(candidate.faces) === faces)
  return after === undefined
    ? undefined
    : { kind: 'room', id: after.id.slice(ROOM_ID_PREFIX.length) }
}
