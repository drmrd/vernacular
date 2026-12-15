// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import { createEmptyProject, createFloor, decodeDocument } from '../../core'
import { valueOf, writtenDocument } from './schema-revision-test-support'

const VERSION_WITH_THE_ROOM_RECORDS = 19
const VERSION_BEFORE_THE_ROOM_RECORDS = 18
const FLOOR_ID = 'g'
const ROOM_KEY = 'wall-a|wall-b'
const STORED_OVERRIDES = { [ROOM_KEY]: { name: 'Hall' } }

const STORED_RECORD = {
  id: 'r1',
  floorId: FLOOR_ID,
  boundary: [
    { wallId: 'wall-a', side: 'positive' },
    { wallId: 'wall-b' },
    { wallId: 'wall-c', side: 'negative' },
  ],
  anchor: { x: 1200, y: 900 },
  name: 'Hall',
}

function documentOfTheEmptyHouse(): Json {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return writtenDocument(project)
}

describe('the room records of a document', () => {
  it('load from a version 19 document as the list it stored', () => {
    const document = documentOfTheEmptyHouse()
    metaOf(document).schemaVersion = VERSION_WITH_THE_ROOM_RECORDS
    document.roomRecords = [STORED_RECORD]

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.project.meta.schemaVersion).toBe(VERSION_WITH_THE_ROOM_RECORDS)
    expect(decoded.project.roomRecords).toEqual([STORED_RECORD])
  })

  it('replace the room overrides of a version 18 document that is read', () => {
    const document = documentOfTheEmptyHouse()
    metaOf(document).schemaVersion = VERSION_BEFORE_THE_ROOM_RECORDS
    document.roomOverrides = STORED_OVERRIDES

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBe(VERSION_BEFORE_THE_ROOM_RECORDS)
    expect(decoded.project.meta.schemaVersion).toBe(VERSION_WITH_THE_ROOM_RECORDS)
    expect(decoded.project.roomRecords).toEqual([
      { id: ROOM_KEY, boundary: [{ wallId: 'wall-a' }, { wallId: 'wall-b' }], name: 'Hall' },
    ])
    expect('roomOverrides' in decoded.project).toBe(false)
  })
})
