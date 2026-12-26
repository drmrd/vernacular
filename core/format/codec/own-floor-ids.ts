import { surfaceKey, type SurfaceTreatment } from '../../model/paint'
import type { Floor, Project, RoomRecord } from '../../model/types'

/** The number after the id of the first floor that repeats it: `floor-ground-2`. */
const FIRST_REPEAT_NUMBER = 2

/** A project whose floors have different ids, and whether a floor needed a new id for that. */
export interface OwnFloorIds {
  readonly project: Project
  readonly floorIdsReplaced: boolean
}

/** A floor that got a new id, with the first floor of the id that both had. */
interface RepeatedFloor {
  readonly first: Floor
  readonly later: Floor
}

function freeIdFrom(id: string, taken: ReadonlySet<string>): string {
  let number = FIRST_REPEAT_NUMBER
  while (taken.has(`${id}-${number}`)) {
    number += 1
  }
  return `${id}-${number}`
}

/** Whether every wall that bounded the room of the record is on the floor. */
function holdsBoundary(floor: Floor, { boundary }: RoomRecord): boolean {
  const wallIds = new Set(floor.walls.map(({ id }) => id))
  return boundary.every(({ wallId }) => wallIds.has(wallId))
}

/**
 * The record under the new id of the floor that has its walls. A record whose walls are also on the
 * first floor, or all on no later one, stays with the first floor.
 */
function onFloorOfItsWalls(record: RoomRecord, repeated: readonly RepeatedFloor[]): RoomRecord {
  const owner = repeated.find(
    ({ first, later }) =>
      first.id === record.floorId && !holdsBoundary(first, record) && holdsBoundary(later, record),
  )
  return owner === undefined ? record : { ...record, floorId: owner.later.id }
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

/**
 * Gives each floor that repeats the id of an earlier floor an id of its own, since every lookup and
 * command names a floor by its id alone. The first floor keeps the id, so what refers to the id
 * refers to that floor, with two exceptions. A room record whose walls are on a later floor goes with
 * them, and the finishes of the floor and the ceiling are copied to each later floor.
 * The new ids follow from the document, so each read of one file gives the same ids.
 */
export function withOwnFloorIds(project: Project): OwnFloorIds {
  const taken = new Set(project.floors.map(({ id }) => id))
  if (taken.size === project.floors.length) {
    return { project, floorIdsReplaced: false }
  }
  const firstById = new Map<string, Floor>()
  const repeated: RepeatedFloor[] = []
  const floors = project.floors.map((floor): Floor => {
    const first = firstById.get(floor.id)
    if (first === undefined) {
      firstById.set(floor.id, floor)
      return floor
    }
    const id = freeIdFrom(floor.id, taken)
    taken.add(id)
    const later = { ...floor, id }
    repeated.push({ first, later })
    return later
  })
  const { paint, roomRecords } = project
  const painted = paint && { paint: withFinishesOnEachFloor(paint, repeated) }
  const moved = roomRecords && {
    roomRecords: roomRecords.map((record) => onFloorOfItsWalls(record, repeated)),
  }
  return { project: { ...project, floors, ...painted, ...moved }, floorIdsReplaced: true }
}
