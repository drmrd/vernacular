// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  failureKindOf,
  valueOf,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import { houseFloor, houseProject } from '../../bay/bay-house-test-support'
import { sampleBoxBay } from '../../bay/bay-test-support'
import { CURRENT_SCHEMA_REVISION, decodeDocument, encodeDocument } from '../../index'
import type { Project } from '../../index'
import type { Bay } from '../../model/bay'

const REVISION_WITH_THE_END_DEPTH = 13
const START_DEPTH_MM = 600
const END_DEPTH_MM = 625

const SKEWED_BOX = sampleBoxBay({ side: 'negative', depth: START_DEPTH_MM, endDepth: END_DEPTH_MM })
const PARALLEL_BOX = sampleBoxBay({ side: 'negative', depth: START_DEPTH_MM })

function projectWith(bay: Bay): Project {
  return houseProject(houseFloor([bay]))
}

function writtenBayOf(document: Json): Json {
  const bay = (document.floors as { bays?: Json[] }[])[0]?.bays?.[0]
  if (bay === undefined) throw new Error('The document has no bay')
  return bay
}

function decodedProject(project: Project): Project {
  return valueOf(decodeDocument(encodeDocument(project, undefined).bytes)).project
}

describe('the second depth of a bay in a document', () => {
  it('survives an encode and a decode', () => {
    const project = projectWith(SKEWED_BOX)

    expect(writtenBayOf(writtenDocument(project)).endDepth).toBe(END_DEPTH_MM)
    expect(decodedProject(project).floors).toEqual(project.floors)
  })

  it('adds no key to a bay with one depth', () => {
    const project = projectWith(PARALLEL_BOX)

    expect('endDepth' in writtenBayOf(writtenDocument(project))).toBe(false)
    expect(decodedProject(project).floors).toEqual(project.floors)
  })

  it('is written at the revision of this build, which is at least the one that adds it', () => {
    const written = writtenDocument(projectWith(SKEWED_BOX))

    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_END_DEPTH)
    expect((written.meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('loads as written and is refused when it is not a number', () => {
    const document = writtenDocument(projectWith(SKEWED_BOX))

    expect(failureKindOf(document)).toBeUndefined()
    writtenBayOf(document).endDepth = 'deep'
    expect(failureKindOf(document)).toBe('format-rules')
  })
})
