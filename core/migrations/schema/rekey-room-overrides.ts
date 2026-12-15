import type { ProjectShape, SchemaMigration } from '../types'

/** Separator an early build joined a room's bounding wall ids with. */
const DASH_ERA_SEPARATOR = '-'

/**
 * Migrates a version-16 document to version 17, rebinding each room override
 * still filed under a dash-era key to the key the kernel's `roomKey` derives today, when no
 * other entry already holds that key.
 *
 * An early build keyed `Project.roomOverrides` by the room's sorted bounding wall
 * ids joined with `-`. Wall ids contain `-` themselves, so that key was ambiguous
 * and `roomKey` now joins with `|`; a document written by the early build keeps
 * overrides the room lookup can no longer find. This migration recovers them by
 * segmenting each stored key against the document's wall ids, then re-joining the
 * segments the way `roomKey` does. A key that does not segment matches no wall and
 * is left untouched. A dash-era key moves only to a key that no other entry holds.
 * When a key already in the current form names the same room, that key keeps its
 * override and wins the room lookup, and the dash-era key stays in the map
 * untouched, in any key order. When two dash-era keys name the same room, the first
 * in the stored order moves and the later one stays. So no data is dropped: a
 * colliding dash-era key stays as a dead key that names no room. The orchestrator
 * advances `meta.schemaVersion`, so the migration must not.
 */
export const rekeyRoomOverridesMigration: SchemaMigration = {
  from: 16,
  migrate(project) {
    const overrides = project.roomOverrides
    if (!isRecord(overrides)) return project

    const wallIds = collectWallIds(project)
    const rekeyed: Record<string, unknown> = {}
    let rewroteAnyKey = false
    for (const [storedKey, override] of Object.entries(overrides)) {
      const resolvedKey = roomKeyFor(storedKey, wallIds)
      // A key is taken when a stored entry holds it, even one the loop has not
      // reached yet, or when an earlier dash key already moved to it.
      const isTaken = Object.hasOwn(overrides, resolvedKey) || Object.hasOwn(rekeyed, resolvedKey)
      const targetKey = isTaken ? storedKey : resolvedKey
      if (targetKey !== storedKey) rewroteAnyKey = true
      rekeyed[targetKey] = override
    }
    return rewroteAnyKey ? { ...project, roomOverrides: rekeyed } : project
  },
}

/**
 * The key `localRoomKey` derives for the room a dash-era key names, or `storedKey`
 * unchanged when it does not segment into known wall ids (so it names no room).
 */
function roomKeyFor(storedKey: string, wallIds: ReadonlySet<string>): string {
  const segments = segmentIntoWallIds(storedKey, wallIds)
  if (segments === undefined) return storedKey
  return localRoomKey([...new Set(segments)].sort())
}

/**
 * This migration's own copy of the kernel's `roomKey` (pre-sorted wall ids joined with
 * `|`), so a later change to the kernel key cannot change what version 17 produces.
 */
function localRoomKey(sortedWallIds: readonly string[]): string {
  return sortedWallIds.join('|')
}

/**
 * Split a dash-joined key back into wall ids, backtracking because a wall id may
 * itself contain the separator. Returns undefined when no split covers the key.
 * Safe because wall ids are UUID-shaped; an importer assigning externally-sourced
 * wall ids should revisit this backtracking.
 */
function segmentIntoWallIds(key: string, wallIds: ReadonlySet<string>): string[] | undefined {
  for (const wallId of wallIds) {
    if (key === wallId) return [wallId]
    if (!key.startsWith(wallId + DASH_ERA_SEPARATOR)) continue
    const remainder = key.slice(wallId.length + DASH_ERA_SEPARATOR.length)
    const rest = segmentIntoWallIds(remainder, wallIds)
    if (rest !== undefined) return [wallId, ...rest]
  }
  return undefined
}

/**
 * Every wall id in the document. A room's walls all sit on one floor, so pooling
 * the floors only widens the vocabulary a stored key is segmented against.
 */
function collectWallIds(project: ProjectShape): Set<string> {
  const wallIds = new Set<string>()
  const floors = project.floors
  if (!Array.isArray(floors)) return wallIds
  for (const floor of floors) {
    const walls = isRecord(floor) ? floor.walls : undefined
    if (!Array.isArray(walls)) continue
    for (const wall of walls) {
      const id = isRecord(wall) ? wall.id : undefined
      if (typeof id === 'string') wallIds.add(id)
    }
  }
  return wallIds
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
