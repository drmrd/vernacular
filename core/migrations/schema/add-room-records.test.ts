import { describe, expect, it } from 'vitest'
import type { ProjectShape } from '../../index'
import { migrateProject } from '../migrate'
import { addRoomRecordsMigration } from './add-room-records'

const VERSION_EIGHTEEN = 18
const VERSION_NINETEEN = 19

const ROOM_KEY = 'wall-a|wall-b|wall-c|wall-d'

interface DocumentShape {
  meta?: { schemaVersion?: number }
  roomOverrides?: Record<string, unknown>
  roomRecords?: unknown[]
}

/**
 * Builds a version-18 project document whose room data is only the keyed overrides, exactly as
 * a loaded-from-disk version-18 document arrives, before any room record existed.
 */
function makeVersionEighteenDocument(extra: Record<string, unknown> = {}): ProjectShape {
  return {
    meta: {
      name: 'P',
      units: 'imperial',
      period: 'victorian',
      schemaVersion: VERSION_EIGHTEEN,
      schemaRevision: 0,
      appVersion: '0.1.0',
      registryVersions: {},
    },
    floors: [],
    roomOverrides: { [ROOM_KEY]: { name: 'Hall', purpose: 'hall' } },
    ...extra,
  } as ProjectShape
}

function asDocument(project: ProjectShape): DocumentShape {
  return project as unknown as DocumentShape
}

describe('add-room-records schema migration', () => {
  it('starts its forward step from schema version 18', () => {
    expect(addRoomRecordsMigration.from).toBe(VERSION_EIGHTEEN)
  })

  it('changes no data of a document that has room overrides and no room records', () => {
    const doc = makeVersionEighteenDocument()

    const migrated = addRoomRecordsMigration.migrate(structuredClone(doc))

    expect(migrated).toEqual(doc)
    expect('roomRecords' in asDocument(migrated)).toBe(false)
  })

  it('keeps the room records a document already carries as they are', () => {
    const roomRecords = [
      { id: 'r1', floorId: 'g', boundary: [{ wallId: 'wall-a', side: 'positive' }], name: 'Hall' },
    ]
    const doc = makeVersionEighteenDocument({ roomRecords })

    const migrated = addRoomRecordsMigration.migrate(structuredClone(doc))

    expect(asDocument(migrated).roomRecords).toEqual(roomRecords)
  })

  it('does not set meta.schemaVersion inside the migration step itself', () => {
    const migrated = addRoomRecordsMigration.migrate(makeVersionEighteenDocument())

    expect(asDocument(migrated).meta?.schemaVersion).toBe(VERSION_EIGHTEEN)
  })

  it('is part of the chain that takes a version 18 document to version 19', () => {
    const doc = makeVersionEighteenDocument()

    const migrated = migrateProject(structuredClone(doc))

    expect(migrated.meta.schemaVersion).toBe(VERSION_NINETEEN)
    expect(asDocument(migrated as unknown as ProjectShape).roomOverrides).toEqual(
      asDocument(doc).roomOverrides,
    )
    expect('roomRecords' in migrated).toBe(false)
  })
})
