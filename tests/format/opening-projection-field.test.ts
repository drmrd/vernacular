// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { HIGHER_REVISION, bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  createEmptyProject,
  createFloor,
  createOpening,
  createTolerantValidator,
  createWall,
  decodeDocument,
  encodeDocument,
} from '../../core'
import type { Project } from '../../core'
import { checkCurrentSchema } from '../../core/format/current-schema'
import { schemaPath } from '../../scripts/schema/build-schema.mjs'
import {
  definitionsOf,
  failureKindOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  withoutTheFieldsOfRevision5,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_THE_PROJECTION = 19
const REVISION_WITH_THE_PROJECTION = 5
const FLOOR_ID = 'floor-1'
const WALL_ID = 'wall-1'
const PROJECTING_ID = 'garden-1'
const FLUSH_ID = 'flush-1'
const STORED_PROJECTION_MM = 420
const EXTENSION_NAMESPACE = 'com.example'
const UNKNOWN_KEY = 'x-unknown-probe'

/** The newest published revision of the version that is older than the one that adds the projection. */
function revisionBeforeTheProjection(): number {
  const folder = schemaPath(VERSION_WITH_THE_PROJECTION, REVISION_WITH_THE_PROJECTION).replace(
    /revision-\d+.*$/,
    '',
  )
  const revisions = readdirSync(folder)
    .map((name) => /^revision-(\d+)$/.exec(name)?.[1])
    .filter((digits): digits is string => digits !== undefined)
    .map(Number)
    .filter((revision) => revision < REVISION_WITH_THE_PROJECTION)
  return Math.max(...revisions)
}

function projectWithAGardenWindow(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall({ x: 0, y: 0 }, { x: 6000, y: 0 }, { id: WALL_ID })
  const floor = createFloor('Ground', { id: FLOOR_ID, walls: [wall] })
  floor.openings = [
    {
      ...createOpening({
        id: PROJECTING_ID,
        type: 'garden-window',
        hostWallId: WALL_ID,
        position: 3000,
      }),
      projection: STORED_PROJECTION_MM,
      extensions: { [EXTENSION_NAMESPACE]: { note: 'kept' } },
    },
    createOpening({
      id: FLUSH_ID,
      type: 'double-hung-window',
      hostWallId: WALL_ID,
      position: 1000,
    }),
  ]
  project.floors = [floor]
  return project
}

function openingsOf(document: Json): Json[] {
  const floor = (document.floors as Json[])[0]
  return (floor?.openings as Json[] | undefined) ?? []
}

function openingNamed(document: Json, id: string): Json {
  const opening = openingsOf(document).find((candidate) => candidate.id === id)
  if (opening === undefined) throw new Error(`The document has no opening ${id}`)
  return opening
}

describe('the projection of an opening', () => {
  it('survives an encode and a decode, and the written bytes name the revision of this build', () => {
    const project = projectWithAGardenWindow()

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.openings).toEqual(project.floors[0]?.openings)
    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('is written by a build of revision 5 or later of this version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(VERSION_WITH_THE_PROJECTION)
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_PROJECTION)
  })

  it('is written as a number on the opening that has it and as no key on the one that has none', () => {
    const document = writtenDocument(projectWithAGardenWindow())

    expect(openingNamed(document, PROJECTING_ID).projection).toBe(STORED_PROJECTION_MM)
    expect('projection' in openingNamed(document, FLUSH_ID)).toBe(false)
  })

  it('keeps an unknown key on an opening that has a projection', () => {
    const document = writtenDocument(projectWithAGardenWindow())
    openingNamed(document, PROJECTING_ID)[UNKNOWN_KEY] = { carrier: 'opening' }
    metaOf(document).schemaRevision = HIGHER_REVISION

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    const kept = openingNamed(writtenDocument(decoded.project), PROJECTING_ID)
    expect(kept[UNKNOWN_KEY]).toEqual({ carrier: 'opening' })
    expect(kept.projection).toBe(STORED_PROJECTION_MM)
  })

  it('loads from a document of the previous revision with no migration and no projection', () => {
    const project = projectWithAGardenWindow()
    delete project.floors[0]!.openings[0]!.projection
    const document = writtenDocument(project)
    metaOf(document).schemaRevision = revisionBeforeTheProjection()

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect('projection' in decoded.project.floors[0]!.openings[0]!).toBe(false)
  })

  it('is read by the validators of the previous revision in tolerant mode, and kept', () => {
    const document = writtenDocument(projectWithAGardenWindow())
    const previous = publishedSchema(VERSION_WITH_THE_PROJECTION, revisionBeforeTheProjection())

    const result = createTolerantValidator(previous)(document)

    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(openingNamed(document, PROJECTING_ID).projection).toBe(STORED_PROJECTION_MM)
  })

  it('is checked strictly', () => {
    const document = writtenDocument(projectWithAGardenWindow())

    expect(checkCurrentSchema(document, 'strict')).toEqual([])
  })

  it('is refused when it is written as text', () => {
    const document = writtenDocument(projectWithAGardenWindow())
    openingNamed(document, PROJECTING_ID).projection = 'deep'

    expect(failureKindOf(document)).toBe('format-rules')
  })
})

describe('the schema revision that adds the projection of an opening', () => {
  // The same revision also adds the bays of a floor, which floor-bays-field pins.
  it('differs from the previous revision only by the optional projection of an opening and the bays of a floor', () => {
    const after = publishedSchema(VERSION_WITH_THE_PROJECTION, REVISION_WITH_THE_PROJECTION)
    const before = publishedSchema(VERSION_WITH_THE_PROJECTION, revisionBeforeTheProjection())

    const opening = definitionsOf(after).Opening!
    expect((opening.properties as Json).projection).toMatchObject({ type: 'number' })
    expect(opening.required as string[]).not.toContain('projection')
    expect(withoutTheFieldsOfRevision5(after)).toEqual(withoutTheAddress(before))
  })
})
