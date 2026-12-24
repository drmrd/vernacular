// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { bytesOf, metaOf } from '../../../tests/fixtures/projects/versions/fixture-documents'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  failureKindOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import { colorFromHex } from '../../color/color'
import { assignSurfaceTreatment } from '../../commands/handlers/paint-commands'
import {
  LEFT_POINT,
  leftRoomSession,
  RIGHT_POINT,
  roomSurfaceAt,
} from '../../commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../commands/testing/room-record-fixtures'
import {
  CURRENT_SCHEMA_REVISION,
  decodeDocument,
  encodeDocument,
  patternTreatment,
  roomSurfaceKey,
  solidTreatment,
} from '../../index'
import type { Point, Project } from '../../index'
import { resolveSurfacePaint } from '../../paint/resolve-surface-paint'

const VERSION_WITH_ROOM_FINISHES = 19
const REVISION_WITH_ROOM_FINISHES = 7
const REVISION_BEFORE_ROOM_FINISHES = 6
const PLANK_WIDTH_MM = 150

const STORY_FLOOR = solidTreatment(colorFromHex('#5f6b73'), 'matte')
const LEFT_FLOOR = patternTreatment('plank', PLANK_WIDTH_MM, [colorFromHex('#c8b89a')])
const LEFT_CEILING = solidTreatment(colorFromHex('#9aa583'), 'satin')

const STORY_FLOOR_KEY = `floor:${GROUND_FLOOR_ID}`

/** Two rooms under a story floor finish, with no room finish and no record. */
function storyFinishedRooms() {
  const session = leftRoomSession()
  const storyFloor = { kind: 'floor' as const, floorId: GROUND_FLOOR_ID }
  session.dispatcher.dispatch(assignSurfaceTreatment(storyFloor, STORY_FLOOR))
  return session
}

/** The same, with a floor and a ceiling finish of its own on the left room. */
function leftFinishedProject(): Project {
  const { project, finish } = storyFinishedRooms()
  finish(LEFT_FLOOR)
  finish(LEFT_CEILING, 'room-ceiling')
  return project
}

function leftRecordIdOf(project: Project): string {
  const [record] = project.roomRecords ?? []
  if (record === undefined) throw new Error('expected a room record')
  return record.id
}

function shownAt(project: Project, point: Point) {
  return {
    floor: resolveSurfacePaint(project, roomSurfaceAt(project, point)),
    ceiling: resolveSurfacePaint(project, roomSurfaceAt(project, point, 'room-ceiling')),
  }
}

function reloaded(project: Project): Project {
  return valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project
}

function decodedProjectOf(document: Json): Project {
  return valueOf(decodeDocument(bytesOf(document))).project
}

function paintOf(document: Json): Json {
  return document.paint as Json
}

function removeRoomEntries(document: Json): void {
  for (const key of Object.keys(paintOf(document))) {
    if (key.startsWith('room-')) delete paintOf(document)[key]
  }
}

function paintDescriptionOf(schema: Json): unknown {
  return (schema.properties as Record<string, Json>).paint?.description
}

function withoutThePaintDescription(schema: Json): Json {
  const copy = withoutTheAddress(schema)
  delete (copy.properties as Record<string, Json>).paint?.description
  return copy
}

describe('the schema revision with room finishes', () => {
  it('is one that this build writes or has passed', () => {
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_ROOM_FINISHES)
  })

  it('states the two room paint keys in the description of paint', () => {
    const schema = publishedSchema(VERSION_WITH_ROOM_FINISHES, REVISION_WITH_ROOM_FINISHES)

    expect(paintDescriptionOf(schema)).toContain('room-floor:<roomRecordId>')
    expect(paintDescriptionOf(schema)).toContain('room-ceiling:<roomRecordId>')
  })

  it('changes nothing but the description of paint', () => {
    const before = publishedSchema(VERSION_WITH_ROOM_FINISHES, REVISION_BEFORE_ROOM_FINISHES)
    const after = publishedSchema(VERSION_WITH_ROOM_FINISHES, REVISION_WITH_ROOM_FINISHES)

    expect(withoutThePaintDescription(after)).toEqual(withoutThePaintDescription(before))
  })
})

describe('the finishes of a room in a document', () => {
  it('come back from an encode and a decode with their records, and each room shows the same', () => {
    const project = leftFinishedProject()

    const decoded = reloaded(project)

    expect(decoded.paint).toEqual(project.paint)
    expect(decoded.roomRecords).toEqual(project.roomRecords)
    expect(shownAt(decoded, LEFT_POINT)).toEqual({ floor: LEFT_FLOOR, ceiling: LEFT_CEILING })
    expect(shownAt(decoded, RIGHT_POINT)).toEqual({ floor: STORY_FLOOR, ceiling: undefined })
    expect((writtenDocument(project).meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('leave a document of the revision before them, with no room entry, showing the story', () => {
    const { project } = storyFinishedRooms()
    const document = writtenDocument(project)
    metaOf(document).schemaRevision = REVISION_BEFORE_ROOM_FINISHES

    const decoded = decodedProjectOf(document)

    expect(decoded.paint).toEqual({ [STORY_FLOOR_KEY]: STORY_FLOOR })
    expect(shownAt(decoded, LEFT_POINT).floor).toEqual(STORY_FLOOR)
    expect(shownAt(decoded, RIGHT_POINT).floor).toEqual(STORY_FLOOR)
  })

  it('are shown from a document that states the revision before them', () => {
    const document = writtenDocument(leftFinishedProject())
    metaOf(document).schemaRevision = REVISION_BEFORE_ROOM_FINISHES

    const decoded = decodedProjectOf(document)

    expect(shownAt(decoded, LEFT_POINT)).toEqual({ floor: LEFT_FLOOR, ceiling: LEFT_CEILING })
  })

  it('load and are written again when an entry names a record that does not exist', () => {
    const ghostKey = roomSurfaceKey('room-floor', 'ghost')
    const document = writtenDocument(storyFinishedRooms().project)
    paintOf(document)[ghostKey] = structuredClone(LEFT_FLOOR)

    expect(failureKindOf(document)).toBeUndefined()
    const decoded = decodedProjectOf(document)

    expect(shownAt(decoded, LEFT_POINT).floor).toEqual(STORY_FLOOR)
    expect(shownAt(decoded, RIGHT_POINT).floor).toEqual(STORY_FLOOR)
    expect(paintOf(writtenDocument(decoded))[ghostKey]).toEqual(LEFT_FLOOR)
  })
})

describe('a room record with no field in a document', () => {
  it('is loaded and written back as it was', () => {
    const project = leftFinishedProject()
    const recordId = leftRecordIdOf(project)
    const document = writtenDocument(project)
    removeRoomEntries(document)
    const stored = structuredClone(document.roomRecords) as Json[]

    const decoded = decodedProjectOf(document)

    expect(stored.map((record) => record.id)).toEqual([recordId])
    expect(Object.keys(stored[0]!).sort()).toEqual(['anchor', 'boundary', 'floorId', 'id'])
    expect(decoded.roomRecords).toEqual(stored)
    expect(writtenDocument(decoded).roomRecords).toEqual(stored)
  })
})
