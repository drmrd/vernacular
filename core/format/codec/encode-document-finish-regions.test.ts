// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { bytesOf, metaOf } from '../../../tests/fixtures/projects/versions/fixture-documents'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import { valueOf, writtenDocument } from '../../../tests/format/schema-revision-test-support'
import {
  NAMED_REGION_ID,
  projectWithFinishRegions,
} from '../../commands/testing/finish-region-fixture'
import { twoLoopsWithOneRecord } from '../../commands/testing/room-record-fixtures'
import { decodeDocument, encodeDocument } from '../../index'
import type { FinishRegion, Project } from '../../index'

const REVISION_BEFORE_FINISH_REGIONS = 9

function reloaded(bytes: Uint8Array): Project {
  return valueOf(decodeDocument(bytes)).project
}

function withoutTheName(project: Project): Project {
  const finishRegions = (project.finishRegions ?? []).map((region): FinishRegion => {
    const unnamed = { ...region }
    delete unnamed.name
    return unnamed
  })
  return { ...project, finishRegions }
}

function namedRegionOf(document: Json): Json {
  const regions = document.finishRegions as Json[]
  return regions.find(({ id }) => id === NAMED_REGION_ID)!
}

describe('the finish regions of a document', () => {
  it('come back from a save and a reload, with or without a room record or a paint entry', () => {
    const project = projectWithFinishRegions()

    const decoded = reloaded(encodeDocument(project, undefined).bytes)

    expect(decoded.finishRegions).toEqual(project.finishRegions)
    expect(decoded.paint).toEqual(project.paint)
  })

  it('are not made up for a document of the revision before them', () => {
    const project = twoLoopsWithOneRecord()
    const document = writtenDocument(project)
    metaOf(document).schemaRevision = REVISION_BEFORE_FINISH_REGIONS

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect(writtenDocument(decoded.project)).toEqual(writtenDocument(project))
    expect(writtenDocument(decoded.project)).not.toHaveProperty('finishRegions')
  })

  it('lose the name of a region from the file when the name is cleared and saved', () => {
    const named = projectWithFinishRegions()
    const previous = encodeDocument(named, undefined).bytes
    expect(namedRegionOf(writtenDocument(reloaded(previous))).name).toBe('Dado')

    const saved = encodeDocument(withoutTheName(named), previous).bytes
    const document = JSON.parse(new TextDecoder().decode(saved)) as Json

    expect(namedRegionOf(document)).not.toHaveProperty('name')
    expect(reloaded(saved).finishRegions).toEqual(withoutTheName(named).finishRegions)
  })
})
