import type { ProjectShape, SchemaMigration } from '../types'

/** Separator a version-18 room key joins its wall ids with. */
const VERSION_EIGHTEEN_KEY_SEPARATOR = '|'

/**
 * Migrates a version-18 document to version 19, rewriting each entry of
 * `roomOverrides` as a room record, in key order. The record's id is the old key,
 * its boundary is the key's walls with no side, and its floor is the floor that
 * holds every one of those walls. A dead key, whose walls no single floor holds,
 * keeps its record with no floor so no user data is dropped. Every other override
 * field carries over, and `roomOverrides` leaves the document. A `roomOverrides` value that
 * is not an object stays in the document unchanged. A hand-written `roomRecords` key in a
 * version-18 document is replaced by the migrated records. The orchestrator advances
 * `meta.schemaVersion`, so the migration must not.
 */
export const roomOverridesToRecordsMigration: SchemaMigration = {
  from: 18,
  migrate(project) {
    const overrides = project.roomOverrides
    if (!isRecord(overrides)) return project

    const floorWallIds = collectFloorWallIds(project)
    const roomRecords = Object.entries(overrides).map(([key, override]) => {
      const wallIds = key.split(VERSION_EIGHTEEN_KEY_SEPARATOR)
      const floorId = floorHoldingAll(wallIds, floorWallIds)
      return {
        ...(isRecord(override) ? withoutComputedFields(override) : {}),
        id: key,
        ...(floorId === undefined ? {} : { floorId }),
        boundary: wallIds.map((wallId) => ({ wallId })),
      }
    })
    const migrated: ProjectShape = { ...project, roomRecords }
    delete migrated.roomOverrides
    return migrated
  },
}

const COMPUTED_FIELDS: ReadonlySet<string> = new Set(['id', 'floorId', 'boundary', 'anchor'])

/** The override without the fields the migration computes from the room key. */
function withoutComputedFields(override: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(override).filter(([name]) => !COMPUTED_FIELDS.has(name)))
}

/** A floor's id with the ids of its walls. */
type FloorWallIds = readonly [floorId: string, wallIds: ReadonlySet<string>]

/** The id of the first floor whose walls include every one of `wallIds`, or undefined when none does. */
function floorHoldingAll(
  wallIds: readonly string[],
  floorWallIds: readonly FloorWallIds[],
): string | undefined {
  for (const [floorId, walls] of floorWallIds) {
    if (wallIds.every((wallId) => walls.has(wallId))) return floorId
  }
  return undefined
}

/** One entry per floor in file order. A list, because two floors of a damaged file can share an id. */
function collectFloorWallIds(project: ProjectShape): readonly FloorWallIds[] {
  const floorWallIds: FloorWallIds[] = []
  const floors = project.floors
  if (!Array.isArray(floors)) return floorWallIds
  for (const floor of floors) {
    if (!isRecord(floor) || typeof floor.id !== 'string') continue
    const walls = Array.isArray(floor.walls) ? floor.walls : []
    const wallIds = walls.flatMap((wall) =>
      isRecord(wall) && typeof wall.id === 'string' ? [wall.id] : [],
    )
    floorWallIds.push([floor.id, new Set(wallIds)])
  }
  return floorWallIds
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
