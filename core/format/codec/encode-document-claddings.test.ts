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
  dispatcherFor,
  GROUND_FLOOR_ID,
  twoLoopsWithoutRecords,
} from '../../commands/testing/room-record-fixtures'
import {
  builtinCladdingPatterns,
  CURRENT_SCHEMA_REVISION,
  decodeDocument,
  encodeDocument,
  exteriorRegionRef,
  getEntry,
  outdoorFaceDrawList,
  patternTreatment,
  surfaceDrawnAs,
  surfaceKey,
} from '../../index'
import type { Project } from '../../index'

const VERSION_WITH_CLADDINGS = 19
const REVISION_WITH_CLADDINGS = 9
const REVISION_BEFORE_CLADDINGS = REVISION_WITH_CLADDINGS - 1
const CLAPBOARD_EXPOSURE_MM = 114
const STONE_COURSE_MM = 350
const UNKNOWN_CLADDING_ID = 'woven-willow'

const CLAD_WALL_ID = `${GROUND_FLOOR_ID}-south`
const WALL_KEY = `wall-face:${CLAD_WALL_ID}:left:exterior`
const STORY_KEY = `story-exterior:${GROUND_FLOOR_ID}`

const WALL_CLADDING = patternTreatment('clapboard', CLAPBOARD_EXPOSURE_MM, [
  colorFromHex('#c9d3c0'),
])
const STORY_CLADDING = patternTreatment('coursed-stone', STONE_COURSE_MM, [
  colorFromHex('#a89f91'),
  colorFromHex('#d8d2c4'),
])

/** A cladding of its own on one side of one wall, and one on the story of that wall. */
function cladProject(): Project {
  const project = twoLoopsWithoutRecords()
  const dispatcher = dispatcherFor(project)
  const wall = exteriorRegionRef(CLAD_WALL_ID, 'left')
  const story = { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID }
  dispatcher.dispatch(assignSurfaceTreatment(wall, WALL_CLADDING))
  dispatcher.dispatch(assignSurfaceTreatment(story, STORY_CLADDING))
  return project
}

/** What the outdoor faces of each side of the wall are drawn with. */
function outdoorFinishes(project: Project) {
  const shownOn = (side: 'left' | 'right') => {
    const list = outdoorFaceDrawList(CLAD_WALL_ID, side, GROUND_FLOOR_ID)
    return project.paint?.[surfaceKey(surfaceDrawnAs(project.paint, list))]
  }
  return { left: shownOn('left'), right: shownOn('right') }
}

function decodedProjectOf(document: Json): Project {
  return valueOf(decodeDocument(bytesOf(document))).project
}

function paintOf(document: Json): Json {
  return document.paint as Json
}

function paintDescriptionOf(schema: Json): unknown {
  return (schema.properties as Record<string, Json>).paint?.description
}

function withoutThePaintDescription(schema: Json): Json {
  const copy = withoutTheAddress(schema)
  delete (copy.properties as Record<string, Json>).paint?.description
  return copy
}

describe('the schema revision with claddings', () => {
  it('is one that this build writes or has passed', () => {
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_CLADDINGS)
  })

  it('states the two cladding keys beside the two room keys in the description of paint', () => {
    const schema = publishedSchema(VERSION_WITH_CLADDINGS, REVISION_WITH_CLADDINGS)

    expect(paintDescriptionOf(schema)).toContain('wall-face:<wallId>:<side>:exterior')
    expect(paintDescriptionOf(schema)).toContain('story-exterior:<floorId>')
    expect(paintDescriptionOf(schema)).toContain('room-floor:<roomRecordId>')
    expect(paintDescriptionOf(schema)).toContain('room-ceiling:<roomRecordId>')
  })

  it('changes nothing but the description of paint', () => {
    const before = publishedSchema(VERSION_WITH_CLADDINGS, REVISION_BEFORE_CLADDINGS)
    const after = publishedSchema(VERSION_WITH_CLADDINGS, REVISION_WITH_CLADDINGS)

    expect(withoutThePaintDescription(after)).toEqual(withoutThePaintDescription(before))
  })
})

describe('the claddings of a wall and of a story in a document', () => {
  it('are written at a revision that tells an older build a newer build wrote the file', () => {
    const meta = writtenDocument(cladProject()).meta as Json

    expect(meta.schemaRevision).toBeGreaterThanOrEqual(REVISION_WITH_CLADDINGS)
  })

  it('come back from an encode and a decode, and each face of the wall shows the same', () => {
    const project = cladProject()
    const shown = { left: WALL_CLADDING, right: STORY_CLADDING }
    expect(outdoorFinishes(project)).toEqual(shown)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project

    expect(Object.keys(decoded.paint ?? {}).sort()).toEqual([STORY_KEY, WALL_KEY])
    expect(decoded.paint).toEqual(project.paint)
    expect(outdoorFinishes(decoded)).toEqual(shown)
  })

  it('are kept by a document that states the revision before them', () => {
    const document = writtenDocument(cladProject())
    metaOf(document).schemaRevision = REVISION_BEFORE_CLADDINGS

    const decoded = decodedProjectOf(document)

    expect(decoded.paint).toEqual({ [WALL_KEY]: WALL_CLADDING, [STORY_KEY]: STORY_CLADDING })
  })

  it('load and are written again with a cladding id that no registry holds', () => {
    const unknown = { ...WALL_CLADDING, patternId: UNKNOWN_CLADDING_ID }
    const document = writtenDocument(cladProject())
    paintOf(document)[WALL_KEY] = structuredClone(unknown)

    expect(getEntry(builtinCladdingPatterns, UNKNOWN_CLADDING_ID)).toBeUndefined()
    expect(failureKindOf(document)).toBeUndefined()
    const rewritten = writtenDocument(decodedProjectOf(document))

    expect(paintOf(rewritten)[WALL_KEY]).toEqual(unknown)
  })
})
