import { describe, expect, it } from 'vitest'
import { versionFixtureBytes } from '../../../tests/fixtures/projects/versions'
import {
  bytesOf,
  fixtureDocument,
  metaOf,
  projectOf,
} from '../../../tests/fixtures/projects/versions/fixture-documents'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  definitionsOf,
  publishedSchema,
  valueOf,
  withSortedRequired,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  colorFromHex,
  surfaceKey,
  tiledImageTreatment,
} from '../../index'
import type { Project, SurfaceRef } from '../../index'
import { decodeDocument } from './decode-document'
import { encodeDocument } from './encode-document'

const VERSION_WITH_TILED_IMAGE = 18
const REVISION_WITH_TILED_IMAGE = 2
const REVISION_BEFORE_TILED_IMAGE = 1
const VERSION_OF_THE_REVISIONS = 18
const FLOOR_ONE: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const LAWN = { scope: 'pack:starter@1.0.0', contentHash: 'hash-lawn' } as const

function projectWithTiledImageFinish(): Project {
  const project = projectOf(versionFixtureBytes(CURRENT_SCHEMA_VERSION))
  const treatment = tiledImageTreatment(LAWN, { tint: colorFromHex('#8a9a5b'), rotation: 30 })
  project.paint = { ...project.paint, [surfaceKey(FLOOR_ONE)]: treatment }
  return project
}

function tiledImageEntryOf(document: Json): Json {
  const entry = (document.paint as Record<string, Json>)[surfaceKey(FLOOR_ONE)]
  if (entry === undefined) throw new Error('The document has no finish on the floor')
  return entry
}

function treatmentVariants(schema: Json): Json[] {
  return definitionsOf(schema).SurfaceTreatment!.anyOf as Json[]
}

function isTiledImageVariant(variant: Json): boolean {
  return ((variant.properties as Json).kind as Json).const === 'tiled-image'
}

function withoutTheTiledImageVariant(schema: Json): Json {
  const copy = structuredClone(schema)
  const treatment = definitionsOf(copy).SurfaceTreatment!
  treatment.anyOf = treatmentVariants(copy).filter((variant) => !isTiledImageVariant(variant))
  delete treatment.description
  delete copy.$id
  return withSortedRequired(copy) as Json
}

function withoutTheAddressAndTheNote(schema: Json): Json {
  const copy = structuredClone(schema)
  delete definitionsOf(copy).SurfaceTreatment!.description
  delete copy.$id
  return withSortedRequired(copy) as Json
}

describe('a document with a tiled-image finish', () => {
  it('is written at the new revision and passes the strict check', () => {
    const project = projectWithTiledImageFinish()

    const encoded = encodeDocument(project, undefined)

    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
    expect(encoded.faults).toEqual([])
  })

  it('is at or below the revision of this build', () => {
    // A later version carries every field of the revisions of version 18.
    const inThisBuild =
      CURRENT_SCHEMA_VERSION > VERSION_WITH_TILED_IMAGE ||
      CURRENT_SCHEMA_REVISION >= REVISION_WITH_TILED_IMAGE
    expect(inThisBuild).toBe(true)
  })

  it('survives a save and a reload', () => {
    const project = projectWithTiledImageFinish()

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.paint).toEqual(project.paint)
  })

  it.each([
    {
      name: 'a rotation that is a string',
      damage: (entry: Json) => void (entry.rotation = '30'),
    },
    { name: 'no tint', damage: (entry: Json) => void delete entry.tint },
    { name: 'a key it does not define', damage: (entry: Json) => void (entry.opacity = 1) },
  ])('is refused when the finish has $name', ({ damage }) => {
    const document = writtenDocument(projectWithTiledImageFinish())
    damage(tiledImageEntryOf(document))

    const result = decodeDocument(bytesOf(document))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.failure.kind).toBe('format-rules')
  })
})

describe('the published schema of the tiled-image finish', () => {
  it('is the only change between the published revision 1 and revision 2 of the schema', () => {
    const before = publishedSchema(VERSION_WITH_TILED_IMAGE, REVISION_BEFORE_TILED_IMAGE)
    const after = publishedSchema(VERSION_WITH_TILED_IMAGE, REVISION_WITH_TILED_IMAGE)

    const variant = treatmentVariants(after).find(isTiledImageVariant)
    expect(variant?.required).toEqual(['kind', 'texture', 'rotation', 'tint'])
    expect(variant?.additionalProperties).toBe(false)
    expect(withoutTheTiledImageVariant(after)).toEqual(withoutTheAddressAndTheNote(before))
  })
})

describe('a document saved before the tiled-image finish', () => {
  it.each([0, 1])('at revision %i opens with the same content', (revision) => {
    const document = fixtureDocument(VERSION_OF_THE_REVISIONS)
    metaOf(document).schemaRevision = revision

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    const migrated = structuredClone(document)
    metaOf(migrated).schemaVersion = CURRENT_SCHEMA_VERSION
    delete metaOf(migrated).schemaRevision
    delete migrated.roomOverrides
    expect({ ...decoded.project, roomRecords: undefined }).toEqual(migrated)
    expect(decoded.savedByNewerBuild).toBe(false)
  })
})
