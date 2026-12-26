// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { projectWithFinishRegions } from '../../core/commands/testing/finish-region-fixture'
import { graftWithTable } from '../../core/format/codec/graft'
import {
  createTolerantValidator,
  CURRENT_SCHEMA_REVISION,
  decodeDocument,
  KNOWN_KEYS,
  KNOWN_ROOT_TYPE,
} from '../../core'
import type { KnownKeyTable } from '../../core'
import { bytesOf, HIGHER_REVISION, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import {
  definitionsOf,
  failureKindOf,
  publishedSchema,
  valueOf,
  withoutTheFinishRegions,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_FINISH_REGIONS = 19
const REVISION_WITH_FINISH_REGIONS = 10
const REVISION_BEFORE_FINISH_REGIONS = 9
const UNKNOWN_KEY = 'x-unknown'
const BAND_REGION = 1
const OUTLINE_REGION = 2
const CEILING_SIDE_REGION = 4

const schemaAfter = () => publishedSchema(VERSION_WITH_FINISH_REGIONS, REVISION_WITH_FINISH_REGIONS)
const schemaBefore = () =>
  publishedSchema(VERSION_WITH_FINISH_REGIONS, REVISION_BEFORE_FINISH_REGIONS)

function documentWithRegions(revision: number = CURRENT_SCHEMA_REVISION): Json {
  const document = writtenDocument(projectWithFinishRegions())
  metaOf(document).schemaRevision = revision
  return document
}

/** The value at a path of keys and list positions below the list of regions. */
function inRegions(document: Json, ...path: (string | number)[]): Json {
  return path.reduce<unknown>((node, step) => (node as Json)[step], document.finishRegions) as Json
}

/** One object of each shape that a region holds, by the path to it. */
const SHAPES: [string, (string | number)[]][] = [
  ['region', [0]],
  ['scope of a region', [0, 'scope']],
  ['part', [0, 'parts', 0]],
  ['run', [0, 'parts', 0, 'run']],
  ['wall side left out of a run', [0, 'parts', 0, 'run', 'except', 0]],
  ['height', [0, 'parts', 0, 'top']],
  ['span', [BAND_REGION, 'parts', 0, 'run', 'spans', 0]],
  ['distance along a wall', [BAND_REGION, 'parts', 0, 'run', 'spans', 0, 'from']],
  ['corner of an outline', [OUTLINE_REGION, 'parts', 0, 'corners', 0]],
  ['line on a ceiling', [CEILING_SIDE_REGION, 'parts', 0, 'lines', 0]],
  ['point on a ceiling', [CEILING_SIDE_REGION, 'parts', 0, 'lines', 0, 'from']],
]

describe('the schema revision with finish regions', () => {
  it('is one that this build writes or has passed', () => {
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_FINISH_REGIONS)
  })

  it('adds an optional list of regions and names their paint key', () => {
    const schema = schemaAfter()
    const properties = schema.properties as Record<string, Json>

    expect(properties).toHaveProperty('finishRegions')
    expect(schema.required).not.toContain('finishRegions')
    expect(definitionsOf(schema)).toHaveProperty('FinishRegion')
    expect(properties.paint?.description).toContain('finish-region:<id>')
  })

  it('changes nothing else but the description of paint', () => {
    const before = schemaBefore()

    expect(withoutTheFinishRegions(schemaAfter(), before)).toEqual(
      withoutTheFinishRegions(before, before),
    )
  })
})

describe('a key that this build does not know, inside a finish region', () => {
  it.each(SHAPES)('is kept on a %s of a newer document through a save', (_shape, path) => {
    expect(failureKindOf(documentWithRegions())).toBeUndefined()
    const document = documentWithRegions(HIGHER_REVISION)
    inRegions(document, ...path)[UNKNOWN_KEY] = 'kept'

    const saved = writtenDocument(valueOf(decodeDocument(bytesOf(document))).project)

    expect(saved.finishRegions).toEqual(document.finishRegions)
    expect(inRegions(saved, ...path)[UNKNOWN_KEY]).toBe('kept')
  })

  it.each([CURRENT_SCHEMA_REVISION, HIGHER_REVISION])(
    'does not excuse a part of an unknown kind at revision %s',
    (revision) => {
      const document = documentWithRegions(revision)
      expect(failureKindOf(document)).toBeUndefined()
      inRegions(document, 0, 'parts', 0).kind = 'cove'

      expect(failureKindOf(document)).toBe('format-rules')
    },
  )
})

/** The table of a build that has no finish regions. */
function tableWithoutRegions(): KnownKeyTable {
  const keys = { ...KNOWN_KEYS.Project.keys }
  delete keys.finishRegions
  return { ...KNOWN_KEYS, [KNOWN_ROOT_TYPE]: { ...KNOWN_KEYS.Project, keys } }
}

describe('a build of the revision before finish regions', () => {
  it('loads a document with them, and its save gives back the list and the paint', () => {
    expect(KNOWN_KEYS.Project.keys).toHaveProperty('finishRegions')
    const document = documentWithRegions()
    const held = structuredClone(document)
    delete held.finishRegions

    const loaded = createTolerantValidator(schemaBefore())(document)
    const saved = graftWithTable(document, held, {
      table: tableWithoutRegions(),
      at: { kind: 'object', type: KNOWN_ROOT_TYPE },
    }) as Json

    expect(loaded.errors).toEqual([])
    expect(saved.finishRegions).toEqual(document.finishRegions)
    expect(saved.paint).toEqual(document.paint)
  })
})
