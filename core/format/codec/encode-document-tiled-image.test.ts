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
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  colorFromHex,
  surfaceKey,
  tiledImageTreatment,
} from '../../index'
import type { Project, SurfaceRef } from '../../index'
import { decodeDocument } from './decode-document'
import { encodeDocument } from './encode-document'

const REVISION_WITH_TILED_IMAGE = 2
const VERSION_OF_THE_REVISIONS = 18
const FLOOR_ONE: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const LAWN = { scope: 'pack:starter@1.0.0', contentHash: 'hash-lawn' } as const

function projectWithTiledImageFinish(): Project {
  const project = projectOf(versionFixtureBytes(CURRENT_SCHEMA_VERSION))
  const treatment = tiledImageTreatment(LAWN, { tint: colorFromHex('#8a9a5b'), rotation: 30 })
  project.paint = { ...project.paint, [surfaceKey(FLOOR_ONE)]: treatment }
  return project
}

function writtenJson(bytes: Uint8Array): Json {
  return JSON.parse(new TextDecoder().decode(bytes))
}

describe('a document with a tiled-image finish', () => {
  it('is written at the new revision and passes the strict check', () => {
    const encoded = encodeDocument(projectWithTiledImageFinish(), undefined)

    expect(metaOf(writtenJson(encoded.bytes)).schemaRevision).toBe(REVISION_WITH_TILED_IMAGE)
    expect(encoded.faults).toEqual([])
  })

  it('survives a save and a reload', () => {
    const project = projectWithTiledImageFinish()

    const decoded = decodeDocument(encodeDocument(project, undefined).bytes)

    expect(decoded.ok && decoded.value.project.paint).toEqual(project.paint)
  })
})

describe('a document saved before the tiled-image finish', () => {
  it.each([0, 1])('at revision %i opens with the same content', (revision) => {
    expect(revision).toBeLessThan(CURRENT_SCHEMA_REVISION)
    const document = fixtureDocument(VERSION_OF_THE_REVISIONS)
    metaOf(document).schemaRevision = revision

    const decoded = decodeDocument(bytesOf(document))

    expect(decoded.ok && decoded.value.project).toEqual(document)
    expect(decoded.ok && decoded.value.savedByNewerBuild).toBe(false)
  })
})
