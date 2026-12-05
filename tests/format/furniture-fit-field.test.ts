// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  decodeDocument,
  encodeDocument,
  isFurnitureFit,
} from '../../core'
import type { FurnitureFit, Project } from '../../core'
import { unzipFolder, zipFolder } from '../../storage/zip/zip-codec'
import {
  definitionsOf,
  publishedSchema,
  valueOf,
  withSortedRequired,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_THE_FIT_FIELD = 18
const REVISION_WITH_THE_FIT_FIELD = 1
const REVISION_BEFORE_THE_FIT_FIELD = 0
const ARCHIVE_ENTRY_NAME = 'vernacular.json'
const PIECE_X_MM = 2000
const PIECE_Y_MM = 1500
const PIECE_WIDTH_MM = 9000
const PIECE_DEPTH_MM = 7000

function projectWithOnePiece(fit?: FurnitureFit): Project {
  const piece = createFurnitureInstance({
    id: 'piece-1',
    assetRef: { scope: 'user', contentHash: 'hash-piece' },
    position: { x: PIECE_X_MM, y: PIECE_Y_MM },
    footprint: { width: PIECE_WIDTH_MM, depth: PIECE_DEPTH_MM },
    ...(fit !== undefined ? { fit } : {}),
  })
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'floor-1' })
  floor.furniture = [piece]
  project.floors = [floor]
  return project
}

function firstPieceOf(document: Json): Json {
  const floors = document.floors as { furniture: Json[] }[]
  const piece = floors[0]?.furniture[0]
  if (piece === undefined) throw new Error('The document has no furniture piece')
  return piece
}

function withoutTheFitField(schema: Json): Json {
  const copy = structuredClone(schema)
  const definitions = definitionsOf(copy)
  delete definitions.FurnitureFit
  delete (definitions.FurnitureInstance!.properties as Json).fit
  delete copy.$id
  return withSortedRequired(copy) as Json
}

function withoutTheAddress(schema: Json): Json {
  const copy = structuredClone(schema)
  delete copy.$id
  return withSortedRequired(copy) as Json
}

describe('the fit of a placed furniture piece', () => {
  it('survives an encode and a decode, and the written bytes name the current revision', () => {
    const project = projectWithOnePiece('stretch')

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.furniture[0]?.fit).toBe('stretch')
    expect(decoded.project.floors).toEqual(project.floors)
    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('accepts a stored fit of contain', () => {
    const document = writtenDocument(projectWithOnePiece())
    firstPieceOf(document).fit = 'contain'

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.project.floors[0]?.furniture[0]?.fit).toBe('contain')
  })

  it.each([
    { name: 'an unknown word', value: 'cover' },
    { name: 'a number', value: 1 },
    { name: 'null', value: null },
    { name: 'a boolean', value: true },
  ])('refuses a fit that is $name', ({ value }) => {
    const document = writtenDocument(projectWithOnePiece('stretch'))
    firstPieceOf(document).fit = value

    const result = decodeDocument(bytesOf(document))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.failure.kind).toBe('format-rules')
  })

  it('writes no fit key for a piece that was never stretched', () => {
    expect('fit' in firstPieceOf(writtenDocument(projectWithOnePiece()))).toBe(false)
  })

  it('loads a revision 0 document that has no fit field, with no migration', () => {
    const document = writtenDocument(projectWithOnePiece())
    metaOf(document).schemaRevision = REVISION_BEFORE_THE_FIT_FIELD
    expect('fit' in firstPieceOf(document)).toBe(false)

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect('fit' in decoded.project.floors[0]!.furniture[0]!).toBe(false)
  })

  it('is at or below the revision of this build', () => {
    // A later version carries every field of the revisions of version 18.
    const inThisBuild =
      CURRENT_SCHEMA_VERSION > VERSION_WITH_THE_FIT_FIELD ||
      CURRENT_SCHEMA_REVISION >= REVISION_WITH_THE_FIT_FIELD
    expect(inThisBuild).toBe(true)
  })

  it('is the only change between the published revision 0 and revision 1 of the schema', () => {
    const before = publishedSchema(VERSION_WITH_THE_FIT_FIELD, REVISION_BEFORE_THE_FIT_FIELD)
    const after = publishedSchema(VERSION_WITH_THE_FIT_FIELD, REVISION_WITH_THE_FIT_FIELD)

    const instance = definitionsOf(after).FurnitureInstance!
    expect((instance.properties as Json).fit).toBeDefined()
    expect(instance.required as string[]).not.toContain('fit')
    expect(definitionsOf(after).FurnitureFit).toBeDefined()
    expect(withoutTheFitField(after)).toEqual(withoutTheAddress(before))
  })

  it('survives a round trip through a .building archive', () => {
    const project = projectWithOnePiece('stretch')
    const entries = new Map([[ARCHIVE_ENTRY_NAME, encodeDocument(project, undefined).bytes]])

    const unpacked = unzipFolder(zipFolder(entries))

    const bytes = unpacked.get(ARCHIVE_ENTRY_NAME)
    expect(bytes).toBeDefined()
    const decoded = valueOf(decodeDocument(bytes!))
    expect(decoded.project.floors[0]?.furniture[0]?.fit).toBe('stretch')
  })
})

describe('isFurnitureFit', () => {
  it.each(['contain', 'stretch'])('accepts %s', (value) => {
    expect(isFurnitureFit(value)).toBe(true)
  })

  it.each(['cover', '', 'Stretch', 1, null, undefined, true, {}])('refuses %s', (value) => {
    expect(isFurnitureFit(value)).toBe(false)
  })
})
