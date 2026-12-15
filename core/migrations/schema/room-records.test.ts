import { describe, expect, it } from 'vitest'
import type { ProjectShape } from '../../index'
import { migrateProject } from '../migrate'
import { roomRecordsMigration } from './room-records'

const VERSION_EIGHTEEN = 18
const VERSION_NINETEEN = 19

const GROUND_ID = 'ground'
const UPPER_ID = 'upper'
const HALL_KEY = 'wall-a|wall-b|wall-c|wall-d'
const BEDROOM_KEY = 'wall-e|wall-f|wall-g|wall-h'
const DEAD_KEY = 'wall-x|wall-y'

const EXTENSION_NAMESPACE = 'com.example.tag'

const CUSTOM_OUTLINE = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 3000 },
]

const FULL_OVERRIDE = {
  name: 'Front Parlor',
  purpose: 'parlor',
  subPurpose: 'Reception Room',
  periodOverride: 'victorian',
  styleOverride: { styleId: 'gothic-revival', vernacular: true },
  ceilingHeight: 3200,
  customPolygon: CUSTOM_OUTLINE,
  extensions: { [EXTENSION_NAMESPACE]: { note: 'kept' } },
}

interface DocumentShape {
  meta?: { schemaVersion?: number }
  roomOverrides?: Record<string, unknown>
  roomRecords?: { id: string; floorId?: string; boundary: unknown[] }[]
}

function floorOf(id: string, wallIds: string[]): Record<string, unknown> {
  return { id, name: id, walls: wallIds.map((wallId) => ({ id: wallId })) }
}

/**
 * Builds a version-18 document whose room data is only the keyed overrides, as a document
 * written before room records existed arrives from disk.
 */
function makeVersionEighteenDocument(overrides?: Record<string, unknown>): ProjectShape {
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
    floors: [
      floorOf(GROUND_ID, ['wall-a', 'wall-b', 'wall-c', 'wall-d']),
      floorOf(UPPER_ID, ['wall-e', 'wall-f', 'wall-g', 'wall-h']),
    ],
    ...(overrides === undefined ? {} : { roomOverrides: overrides }),
  } as unknown as ProjectShape
}

function asDocument(project: ProjectShape): DocumentShape {
  return project as unknown as DocumentShape
}

function recordsOf(project: ProjectShape): NonNullable<DocumentShape['roomRecords']> {
  return asDocument(project).roomRecords ?? []
}

function migrated(overrides?: Record<string, unknown>): ProjectShape {
  return roomRecordsMigration.migrate(structuredClone(makeVersionEighteenDocument(overrides)))
}

describe('room-records schema migration', () => {
  it('starts its forward step from schema version 18', () => {
    expect(roomRecordsMigration.from).toBe(VERSION_EIGHTEEN)
  })

  it('turns each room override into a record whose id is the old room key', () => {
    const result = migrated({ [HALL_KEY]: { name: 'Hall' }, [BEDROOM_KEY]: { name: 'Bedroom' } })

    expect(recordsOf(result).map((record) => record.id)).toEqual([HALL_KEY, BEDROOM_KEY])
  })

  it('binds a record to the wall ids of its key, with no side', () => {
    const result = migrated({ [HALL_KEY]: { name: 'Hall' } })

    expect(recordsOf(result)[0]?.boundary).toEqual([
      { wallId: 'wall-a' },
      { wallId: 'wall-b' },
      { wallId: 'wall-c' },
      { wallId: 'wall-d' },
    ])
  })

  it('places a record on the floor that holds its walls', () => {
    const result = migrated({ [HALL_KEY]: { name: 'Hall' }, [BEDROOM_KEY]: { name: 'Bedroom' } })

    expect(recordsOf(result).map((record) => record.floorId)).toEqual([GROUND_ID, UPPER_ID])
  })

  it('keeps every field of the override on its record', () => {
    const result = migrated({ [HALL_KEY]: FULL_OVERRIDE })

    expect(recordsOf(result)[0]).toMatchObject(FULL_OVERRIDE)
  })

  it('keeps a dead key as a record with no floor', () => {
    const result = migrated({ [DEAD_KEY]: { name: 'Lost room' } })

    const [record] = recordsOf(result)
    expect(record).toMatchObject({
      id: DEAD_KEY,
      name: 'Lost room',
      boundary: [{ wallId: 'wall-x' }, { wallId: 'wall-y' }],
    })
    expect(record !== undefined && 'floorId' in record).toBe(false)
  })

  it('leaves no room overrides in the document', () => {
    const result = migrated({ [HALL_KEY]: { name: 'Hall' } })

    expect('roomOverrides' in asDocument(result)).toBe(false)
  })

  it('adds no room records to a document that has no room overrides', () => {
    const doc = makeVersionEighteenDocument()

    const result = roomRecordsMigration.migrate(structuredClone(doc))

    expect(result).toEqual(doc)
    expect('roomRecords' in asDocument(result)).toBe(false)
  })

  it('does not set meta.schemaVersion inside the migration step itself', () => {
    const result = migrated({ [HALL_KEY]: { name: 'Hall' } })

    expect(asDocument(result).meta?.schemaVersion).toBe(VERSION_EIGHTEEN)
  })

  it('is part of the chain that takes a version 18 document to version 19', () => {
    const doc = makeVersionEighteenDocument({ [HALL_KEY]: { name: 'Hall' } })

    const result = migrateProject(structuredClone(doc)) as unknown as ProjectShape

    expect(asDocument(result).meta?.schemaVersion).toBe(VERSION_NINETEEN)
    expect(recordsOf(result).map((record) => record.id)).toEqual([HALL_KEY])
    expect('roomOverrides' in asDocument(result)).toBe(false)
  })
})
