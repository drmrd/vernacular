import type { SchemaMigration } from '../types'

/**
 * Migrates a version-18 document to version 19. `Project.roomRecords` is an optional
 * field, so a version-18-and-earlier document simply omits it and is already valid at
 * version 19; this migration is a passthrough. The orchestrator advances
 * `meta.schemaVersion`, so the migration must not.
 */
export const addRoomRecordsMigration: SchemaMigration = {
  from: 18,
  migrate(project) {
    return project
  },
}
