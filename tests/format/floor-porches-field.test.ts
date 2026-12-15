// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { HIGHER_REVISION, bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import {
  CURRENT_SCHEMA_REVISION,
  CURRENT_SCHEMA_VERSION,
  createEmptyProject,
  createFloor,
  createTolerantValidator,
  decodeDocument,
  encodeDocument,
} from '../../core'
import type { Porch, Project } from '../../core'
import { checkCurrentSchema } from '../../core/format/current-schema'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import {
  definitionsOf,
  failureKindOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  withSortedRequired,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_THE_PORCHES = 18
const REVISION_WITH_THE_PORCHES = 5
const REVISION_BEFORE_THE_PORCHES = 4
const FLOOR_ID = 'floor-1'
const EXTENSION_NAMESPACE = 'com.example'
const UNKNOWN_KEY = 'x-unknown-probe'
const PORCH_DEFINITIONS = [
  'Porch',
  'PorchEdge',
  'PorchEdgeKind',
  'PorchSupports',
  'PorchSteps',
  'PorchRoof',
  'PorchRailing',
  'PorchWallTie',
]

const SAMPLE = samplePorch()
const STORED_PORCH: Porch = {
  ...SAMPLE,
  name: 'Front porch',
  wallTie: 'ledger',
  outline: SAMPLE.outline.map((edge) =>
    edge.id === 'east' ? { ...edge, roofEdge: 'gable' as const } : edge,
  ),
  extensions: { [EXTENSION_NAMESPACE]: { note: 'kept' } },
}

function projectWith(porches?: Porch[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: FLOOR_ID })
  if (porches !== undefined) floor.porches = porches
  project.floors = [floor]
  return project
}

function firstFloorOf(document: Json): Json {
  const floor = (document.floors as Json[])[0]
  if (floor === undefined) throw new Error('The document has no floor')
  return floor
}

function firstPorchOf(document: Json): Json {
  const porch = (firstFloorOf(document).porches as Json[] | undefined)?.[0]
  if (porch === undefined) throw new Error('The document has no porch')
  return porch
}

function withoutThePorches(schema: Json): Json {
  const copy = structuredClone(schema)
  const definitions = definitionsOf(copy)
  for (const name of PORCH_DEFINITIONS) delete definitions[name]
  delete (definitions.Floor!.properties as Json).porches
  delete copy.$id
  return withSortedRequired(copy) as Json
}

describe('the porches of a floor', () => {
  it('survive an encode and a decode, and the written bytes name the revision of this build', () => {
    const project = projectWith([STORED_PORCH])

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.porches).toEqual([STORED_PORCH])
    expect(decoded.project.floors).toEqual(project.floors)
    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('are kept when a document of the version that added them is migrated to this build', () => {
    const document = writtenDocument(projectWith([STORED_PORCH]))
    metaOf(document).schemaVersion = VERSION_WITH_THE_PORCHES
    metaOf(document).schemaRevision = REVISION_WITH_THE_PORCHES

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBe(VERSION_WITH_THE_PORCHES)
    expect(decoded.project.meta.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(decoded.project.floors[0]?.porches).toEqual([STORED_PORCH])
  })

  it('keep an unknown key of a porch when a newer revision wrote the document', () => {
    const document = writtenDocument(projectWith([STORED_PORCH]))
    firstPorchOf(document)[UNKNOWN_KEY] = { carrier: STORED_PORCH.id }
    metaOf(document).schemaRevision = HIGHER_REVISION

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.project.floors[0]?.porches).toEqual([
      { ...STORED_PORCH, [UNKNOWN_KEY]: { carrier: STORED_PORCH.id } },
    ])
    expect(firstPorchOf(writtenDocument(decoded.project))[UNKNOWN_KEY]).toEqual({
      carrier: STORED_PORCH.id,
    })
  })

  it('load from a document that has none, with no porches key and no migration', () => {
    const document = writtenDocument(projectWith())
    expect('porches' in firstFloorOf(document)).toBe(false)

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect('porches' in decoded.project.floors[0]!).toBe(false)
    expect('porches' in firstFloorOf(writtenDocument(decoded.project))).toBe(false)
  })

  it('write a built empty list as an absent key', () => {
    expect('porches' in firstFloorOf(writtenDocument(projectWith([])))).toBe(false)
  })

  it('write a decoded empty list as an absent key', () => {
    const stored = writtenDocument(projectWith())
    firstFloorOf(stored).porches = []
    const decoded = valueOf(decodeDocument(bytesOf(stored)))
    expect(decoded.project.floors[0]?.porches).toEqual([])

    expect('porches' in firstFloorOf(writtenDocument(decoded.project))).toBe(false)
  })

  it('write no porches key when a save removes the last porch of the previous file', () => {
    const previous = encodeDocument(projectWith([STORED_PORCH]), undefined).bytes

    const saved = encodeDocument(projectWith([]), previous).bytes
    const document = JSON.parse(new TextDecoder().decode(saved)) as Json

    expect('porches' in firstFloorOf(document)).toBe(false)
  })

  it('are read by the validators of the previous revision in tolerant mode, and kept', () => {
    const document = writtenDocument(projectWith([STORED_PORCH]))
    const previous = publishedSchema(VERSION_WITH_THE_PORCHES, REVISION_BEFORE_THE_PORCHES)

    const result = createTolerantValidator(previous)(document)

    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(firstFloorOf(document).porches).toEqual([STORED_PORCH])
  })

  it('are checked strictly, and the check names a porch that lacks its deck drop', () => {
    const document = writtenDocument(projectWith([STORED_PORCH]))
    expect(checkCurrentSchema(document, 'strict')).toEqual([])
    delete firstPorchOf(document).deckDrop

    const faults = checkCurrentSchema(document, 'strict')

    const missing = faults.find((fault) => fault.rule === 'required')
    expect(missing?.path).toBe('/floors/0/porches/0')
    expect(missing?.message).toContain('deckDrop')
  })

  it.each([
    {
      name: 'an edge of the kind closed',
      damage: (porch: Json) => ((porch.outline as Json[])[0]!.kind = 'closed'),
    },
    {
      name: 'a supports shape octagonal',
      damage: (porch: Json) => ((porch.supports as Json).shape = 'octagonal'),
    },
    {
      name: 'a wall tie bolted',
      damage: (porch: Json) => (porch.wallTie = 'bolted'),
    },
    {
      name: 'a plate height written inside the roof',
      damage: (porch: Json) => ((porch.roof as Json).plateHeight = 2700),
    },
  ])('refuse $name', ({ damage }) => {
    const document = writtenDocument(projectWith([STORED_PORCH]))
    damage(firstPorchOf(document))

    expect(failureKindOf(document)).toBe('format-rules')
  })
})

describe('the schema revision that adds the porches of a floor', () => {
  it('differs from the previous revision only by the optional porches of a floor', () => {
    const after = publishedSchema(VERSION_WITH_THE_PORCHES, REVISION_WITH_THE_PORCHES)
    const before = publishedSchema(VERSION_WITH_THE_PORCHES, REVISION_BEFORE_THE_PORCHES)

    const floor = definitionsOf(after).Floor!
    expect((floor.properties as Json).porches).toBeDefined()
    expect(floor.required as string[]).not.toContain('porches')
    for (const name of PORCH_DEFINITIONS) expect(definitionsOf(after)[name], name).toBeDefined()
    expect(withoutThePorches(after)).toEqual(withoutTheAddress(before))
  })
})

describe('the porch definitions of the schema', () => {
  const porch = () =>
    definitionsOf(publishedSchema(VERSION_WITH_THE_PORCHES, REVISION_WITH_THE_PORCHES))

  it('list the plate height and the wall tie on the porch and require neither', () => {
    const definition = porch().Porch!

    expect(Object.keys(definition.properties as Json)).toEqual(
      expect.arrayContaining(['plateHeight', 'wallTie']),
    )
    expect(definition.required as string[]).not.toContain('plateHeight')
    expect(definition.required as string[]).not.toContain('wallTie')
  })

  it('give the porch roof exactly a pitch and an overhang, both required', () => {
    const definition = porch().PorchRoof!

    expect(Object.keys(definition.properties as Json).sort()).toEqual(['overhang', 'pitch'])
    expect([...(definition.required as string[])].sort()).toEqual(['overhang', 'pitch'])
  })
})
