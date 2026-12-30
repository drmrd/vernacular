// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { metaOf } from '../../../tests/fixtures/projects/versions/fixture-documents'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  decodedProjectOf,
  definitionsOf,
  failureKindOf,
  paintDescriptionOf,
  paintOf,
  publishedSchema,
  valueOf,
  withoutThePaintDescription,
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
  builtinInteriorWallCoverings,
  CURRENT_SCHEMA_REVISION,
  decodeDocument,
  encodeDocument,
  getEntry,
  patternTreatment,
  roomSurfaceKey,
  surfaceKey,
} from '../../index'
import type { Point, Project } from '../../index'
import { resolveSurfacePaint } from '../../paint/resolve-surface-paint'

const VERSION_WITH_WALL_KEYS = 19
const REVISION_WITH_WALL_KEYS = 12
const REVISION_BEFORE_WALL_KEYS = REVISION_WITH_WALL_KEYS - 1
const PAPER_REPEAT_MM = 530
const BEAD_SPACING_MM = 50
const UNKNOWN_COVERING_ID = 'woven-rush'

const ROOM_COVERING = patternTreatment('striped-wallpaper', PAPER_REPEAT_MM, [
  colorFromHex('#e6dcc4'),
  colorFromHex('#8a5a4a'),
])
const STORY_COVERING = patternTreatment('beadboard', BEAD_SPACING_MM, [
  colorFromHex('#ece7da'),
  colorFromHex('#bdb8ab'),
])

const STORY_WALLS = { kind: 'story-walls' as const, floorId: GROUND_FLOOR_ID }
const STORY_WALLS_KEY = surfaceKey(STORY_WALLS)

/** A covering on the walls of the left room, and one on the walls of the story. */
function coveredProject(): Project {
  const { project, dispatcher, finish } = leftRoomSession()
  finish(ROOM_COVERING, 'room-walls')
  dispatcher.dispatch(assignSurfaceTreatment(STORY_WALLS, STORY_COVERING))
  return project
}

function roomWallsKeyOf(project: Project): string {
  const [record] = project.roomRecords ?? []
  if (record === undefined) throw new Error('expected a room record')
  return roomSurfaceKey('room-walls', record.id)
}

function wallsAt(project: Project, point: Point) {
  return resolveSurfacePaint(project, roomSurfaceAt(project, point, 'room-walls'))
}

/** The schema without the two descriptions that the revision with the wall keys rewrites. */
function withoutTheDescriptionsOfWalls(schema: Json): Json {
  const copy = withoutThePaintDescription(schema)
  delete definitionsOf(copy).SurfaceTreatment!.description
  return copy
}

function paintDescriptionWithWallKeys(): unknown {
  return paintDescriptionOf(publishedSchema(VERSION_WITH_WALL_KEYS, REVISION_WITH_WALL_KEYS))
}

function treatmentDescriptionWithWallKeys(): string | undefined {
  const schema = publishedSchema(VERSION_WITH_WALL_KEYS, REVISION_WITH_WALL_KEYS)
  const description = definitionsOf(schema).SurfaceTreatment?.description as string | undefined
  return description?.replace(/\s+/g, ' ')
}

describe('the schema revision with the walls of a room and of a story', () => {
  it('is one that this build writes or has passed', () => {
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_WALL_KEYS)
  })

  it.each([
    'room-walls:<roomRecordId>',
    'story-walls:<floorId>',
    'room-floor:<roomRecordId>',
    'room-ceiling:<roomRecordId>',
    'wall-face:<wallId>:<side>:exterior',
    'story-exterior:<floorId>',
    '`wall-face:<wallId>:<side>`',
    'finish-region:<id>',
  ])('names %s in the description of paint', (keyForm) => {
    expect(paintDescriptionWithWallKeys()).toContain(keyForm)
  })

  it('gives the draw order of a stretch toward a room, and what a missing record does', () => {
    const description = String(paintDescriptionWithWallKeys()).replace(/\s+/g, ' ')

    expect(description).toContain(
      'A stretch of a wall toward a room draws the first of these that has an entry: the whole side under `wall-face:<wallId>:<side>`, the walls of its room, then the walls of its story.',
    )
    expect(description).toContain(
      'An entry whose room record is missing is kept and shows nowhere.',
    )
  })

  it('names the coverings of interior walls in the description of a treatment', () => {
    const description = treatmentDescriptionWithWallKeys()

    expect(description).toMatch(/interior[- ]wall coverings?|coverings? of (an )?interior walls?/)
  })

  it.each(['repeat of a paper', 'bead spacing', 'board width', 'tile height'])(
    'says that the scale of a covering can be the %s',
    (unit) => {
      expect(treatmentDescriptionWithWallKeys()).toContain(unit)
    },
  )

  it.each([
    '`brick` belongs to a brick bond and means nothing on another pattern',
    'Its lengths are actual sizes, without mortar.',
    'does not scale the lengths of `brick`',
    'stone or brick course height',
  ])('still says "%s" of a treatment', (statement) => {
    expect(treatmentDescriptionWithWallKeys()).toContain(statement)
  })

  it('changes nothing but the descriptions of paint and of a surface treatment', () => {
    const before = publishedSchema(VERSION_WITH_WALL_KEYS, REVISION_BEFORE_WALL_KEYS)
    const after = publishedSchema(VERSION_WITH_WALL_KEYS, REVISION_WITH_WALL_KEYS)

    expect(withoutTheDescriptionsOfWalls(after)).toEqual(withoutTheDescriptionsOfWalls(before))
  })
})

describe('the coverings of the walls of a room and of a story in a document', () => {
  it('come back from an encode and a decode, and each room shows the same', () => {
    const project = coveredProject()

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project

    expect(Object.keys(decoded.paint ?? {}).sort()).toEqual([
      roomWallsKeyOf(project),
      STORY_WALLS_KEY,
    ])
    expect(decoded.paint).toEqual(project.paint)
    expect(decoded.roomRecords).toEqual(project.roomRecords)
    expect(wallsAt(decoded, LEFT_POINT)).toEqual(ROOM_COVERING)
    expect(wallsAt(decoded, RIGHT_POINT)).toEqual(STORY_COVERING)
  })

  it('load and are written again when an entry names a record that does not exist', () => {
    const ghostKey = roomSurfaceKey('room-walls', 'ghost')
    const document = writtenDocument(coveredProject())
    paintOf(document)[ghostKey] = structuredClone(ROOM_COVERING)

    expect(failureKindOf(document)).toBeUndefined()
    const rewritten = writtenDocument(decodedProjectOf(document))

    expect(paintOf(rewritten)[ghostKey]).toEqual(ROOM_COVERING)
  })

  it('are read with no repair from a document that states the revision before them', () => {
    const project = coveredProject()
    const document = writtenDocument(project)
    metaOf(document).schemaRevision = REVISION_BEFORE_WALL_KEYS

    const decoded = valueOf(decodeDocument(new TextEncoder().encode(JSON.stringify(document))))

    expect(decoded.migratedFrom).toBeUndefined()
    expect(decoded.savedByNewerBuild).toBe(false)
    expect(decoded.floorIdsReplaced).toBe(false)
    expect(decoded.project.paint).toEqual({
      [roomWallsKeyOf(project)]: ROOM_COVERING,
      [STORY_WALLS_KEY]: STORY_COVERING,
    })
  })

  it('load and are written again with a covering id that no registry holds', () => {
    const unknown = { ...ROOM_COVERING, patternId: UNKNOWN_COVERING_ID }
    const project = coveredProject()
    const document = writtenDocument(project)
    paintOf(document)[roomWallsKeyOf(project)] = structuredClone(unknown)

    expect(getEntry(builtinInteriorWallCoverings, UNKNOWN_COVERING_ID)).toBeUndefined()
    expect(failureKindOf(document)).toBeUndefined()
    const rewritten = writtenDocument(decodedProjectOf(document))

    expect(paintOf(rewritten)[roomWallsKeyOf(project)]).toEqual(unknown)
  })
})
