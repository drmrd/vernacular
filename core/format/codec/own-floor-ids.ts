import { surfaceKey, type SurfaceTreatment } from '../../model/paint'
import type { Floor, Project } from '../../model/types'
import { freeIdFrom } from './free-id'
import { roomRecordsOnEachFloor, type RepeatedFloor } from './room-records-on-each-floor'

/** A project whose floors have different ids, and whether a floor needed a new id for that. */
export interface OwnFloorIds {
  readonly project: Project
  readonly floorIdsReplaced: boolean
}

/**
 * Gives each floor that repeats the id of an earlier floor an id of its own, since every lookup and
 * command names a floor by its id alone. The first floor keeps the id, so what refers to the id
 * refers to that floor, with two exceptions: each floor gets the room records that name a room of it,
 * and the finishes of the floor and the ceiling. The new ids follow from the document, so each read
 * of one file gives the same ids.
 */
export function withOwnFloorIds(project: Project): OwnFloorIds {
  const { floors, repeated } = separateFloors(project.floors)
  if (repeated.length === 0) {
    return { project, floorIdsReplaced: false }
  }
  const { paint, roomRecords } = project
  const painted = paint && { paint: withFinishesOnEachFloor(paint, repeated) }
  const named = roomRecords && { roomRecords: roomRecordsOnEachFloor(roomRecords, repeated) }
  return { project: { ...project, floors, ...painted, ...named }, floorIdsReplaced: true }
}

function separateFloors(stored: readonly Floor[]): {
  readonly floors: Floor[]
  readonly repeated: readonly RepeatedFloor[]
} {
  const taken = new Set(stored.map(({ id }) => id))
  const firstById = new Map<string, Floor>()
  const repeated: RepeatedFloor[] = []
  const floors = stored.map((floor): Floor => {
    const first = firstById.get(floor.id)
    if (first === undefined) {
      firstById.set(floor.id, floor)
      return floor
    }
    const later = { ...floor, id: freeIdFrom(floor.id, taken) }
    taken.add(later.id)
    repeated.push({ first, later })
    return later
  })
  return { floors, repeated }
}

/** The surfaces whose finish is stored under the id of the floor. */
const FLOOR_SURFACE_KINDS = ['floor', 'ceiling'] as const

/** The paint in which each later floor also has the finishes stored under the id that it shared. */
function withFinishesOnEachFloor(
  paint: Record<string, SurfaceTreatment>,
  repeated: readonly RepeatedFloor[],
): Record<string, SurfaceTreatment> {
  const copies = repeated.flatMap(({ first, later }) =>
    FLOOR_SURFACE_KINDS.flatMap((kind) => {
      const finish = paint[surfaceKey({ kind, floorId: first.id })]
      return finish === undefined
        ? []
        : [[surfaceKey({ kind, floorId: later.id }), finish] as const]
    }),
  )
  return { ...paint, ...Object.fromEntries(copies) }
}
