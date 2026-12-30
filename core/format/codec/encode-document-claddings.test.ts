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
const BARE_WALL_ID = `${GROUND_FLOOR_ID}-east`
const WALL_KEY = `wall-face:${CLAD_WALL_ID}:right:exterior`
const STORY_KEY = `story-exterior:${GROUND_FLOOR_ID}`

const WALL_CLADDING = patternTreatment('clapboard', CLAPBOARD_EXPOSURE_MM, [
  colorFromHex('#c9d3c0'),
])
const STORY_CLADDING = patternTreatment('coursed-stone', STONE_COURSE_MM, [
  colorFromHex('#a89f91'),
  colorFromHex('#d8d2c4'),
])

/** A cladding of its own outdoors on one wall, and one on the story of that wall. */
function cladProject(): Project {
  const project = twoLoopsWithoutRecords()
  const dispatcher = dispatcherFor(project)
  const wall = exteriorRegionRef(CLAD_WALL_ID, 'right')
  const story = { kind: 'story-exterior' as const, floorId: GROUND_FLOOR_ID }
  dispatcher.dispatch(assignSurfaceTreatment(wall, WALL_CLADDING))
  dispatcher.dispatch(assignSurfaceTreatment(story, STORY_CLADDING))
  return project
}

/** What the outdoor face of a wall of the loop is drawn with; its right side is outdoors. */
function outdoorFinishOf(project: Project, wallId: string) {
  const list = outdoorFaceDrawList(wallId, 'right', GROUND_FLOOR_ID)
  return project.paint?.[surfaceKey(surfaceDrawnAs(project.paint, list))]
}

/** What the clad wall and a wall with no cladding of its own show outdoors. */
function outdoorFinishes(project: Project) {
  return {
    south: outdoorFinishOf(project, CLAD_WALL_ID),
    east: outdoorFinishOf(project, BARE_WALL_ID),
  }
}

/** The schema without the two descriptions that the revision with claddings rewrites. */
function withoutTheDescriptionsOfCladdings(schema: Json): Json {
  const copy = withoutThePaintDescription(schema)
  delete definitionsOf(copy).SurfaceTreatment!.description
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

  it('names claddings and what their scale measures in the description of a treatment', () => {
    const schema = publishedSchema(VERSION_WITH_CLADDINGS, REVISION_WITH_CLADDINGS)
    const description = definitionsOf(schema).SurfaceTreatment?.description

    expect(description).toContain('floor, roofing, or cladding')
    expect(description).toContain('lapped board exposure')
    expect(description).toContain('batten spacing')
    expect(description).toContain('stone course height')
  })

  it('changes nothing but the descriptions of paint and of a surface treatment', () => {
    const before = publishedSchema(VERSION_WITH_CLADDINGS, REVISION_BEFORE_CLADDINGS)
    const after = publishedSchema(VERSION_WITH_CLADDINGS, REVISION_WITH_CLADDINGS)

    expect(withoutTheDescriptionsOfCladdings(after)).toEqual(
      withoutTheDescriptionsOfCladdings(before),
    )
  })
})

describe('the claddings of a wall and of a story in a document', () => {
  it('are written at a revision that tells an older build a newer build wrote the file', () => {
    const meta = writtenDocument(cladProject()).meta as Json

    expect(meta.schemaRevision).toBeGreaterThanOrEqual(REVISION_WITH_CLADDINGS)
  })

  it('come back from an encode and a decode, and each wall shows the same outdoors', () => {
    const project = cladProject()
    const shown = { south: WALL_CLADDING, east: STORY_CLADDING }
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
