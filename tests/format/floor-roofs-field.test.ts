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
  createRoof,
  decodeDocument,
  encodeDocument,
} from '../../core'
import type { Project, Roof } from '../../core'
import { GABLE_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'
import {
  definitionsOf,
  failureKindOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  withSortedRequired,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_THE_ROOFS = 18
const REVISION_WITH_THE_ROOFS = 3
const REVISION_BEFORE_THE_ROOFS = 2
const EXTENSION_NAMESPACE = 'com.example'
const BARE_ROOF_PITCH = 0.25
const BARE_ROOF_OVERHANG_MM = 300
const BARE_ROOF_LENGTH_MM = 4000
const BARE_ROOF_DEPTH_MM = 3000

const NAMED_GABLE_ROOF: Roof = sampleRoof(GABLE_KINDS, {
  id: 'roof-gable',
  name: 'Main roof',
  extensions: { [EXTENSION_NAMESPACE]: { note: 'kept' } },
})

const BARE_ROOF: Roof = createRoof({
  id: 'roof-bare',
  edges: [
    { id: 'a', start: { x: 0, y: 0 } },
    { id: 'b', start: { x: BARE_ROOF_LENGTH_MM, y: 0 } },
    { id: 'c', start: { x: BARE_ROOF_LENGTH_MM, y: BARE_ROOF_DEPTH_MM } },
    { id: 'd', start: { x: 0, y: BARE_ROOF_DEPTH_MM } },
  ],
  pitch: BARE_ROOF_PITCH,
  overhang: BARE_ROOF_OVERHANG_MM,
})

function projectWith(roofs?: Roof[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'floor-1' })
  if (roofs !== undefined) floor.roofs = roofs
  project.floors = [floor]
  return project
}

function firstRoofOf(document: Json): Json {
  const floors = document.floors as { roofs?: Json[] }[]
  const roof = floors[0]?.roofs?.[0]
  if (roof === undefined) throw new Error('The document has no roof')
  return roof
}

function withoutTheRoofs(schema: Json): Json {
  const copy = structuredClone(schema)
  const definitions = definitionsOf(copy)
  delete definitions.Roof
  delete definitions.RoofEdge
  delete definitions.RoofEdgeKind
  delete (definitions.Floor!.properties as Json).roofs
  delete copy.$id
  return withSortedRequired(copy) as Json
}

describe('the roofs of a floor', () => {
  it('survive an encode and a decode, and the written bytes name the current revision', () => {
    const project = projectWith([NAMED_GABLE_ROOF, BARE_ROOF])

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.roofs).toEqual([NAMED_GABLE_ROOF, BARE_ROOF])
    expect(decoded.project.floors).toEqual(project.floors)
    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('write no roofs key for a floor with no roof', () => {
    const floors = writtenDocument(projectWith()).floors as Json[]

    expect('roofs' in floors[0]!).toBe(false)
  })

  it('load from a revision 2 document that has none, with no migration', () => {
    const document = writtenDocument(projectWith())
    metaOf(document).schemaRevision = REVISION_BEFORE_THE_ROOFS

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect('roofs' in decoded.project.floors[0]!).toBe(false)
  })

  it('are at or below the revision of this build', () => {
    // A later version carries every field of the revisions of version 18.
    const inThisBuild =
      CURRENT_SCHEMA_VERSION > VERSION_WITH_THE_ROOFS ||
      CURRENT_SCHEMA_REVISION >= REVISION_WITH_THE_ROOFS
    expect(inThisBuild).toBe(true)
  })

  it.each([
    {
      name: 'an edge of the kind valley',
      damage: (roof: Json) => ((roof.outline as Json[])[0]!.kind = 'valley'),
    },
    { name: 'a roof with no pitch', damage: (roof: Json) => delete roof.pitch },
    {
      name: 'an edge with no id',
      damage: (roof: Json) => delete (roof.outline as Json[])[0]!.id,
    },
    { name: 'a roof with an unknown key', damage: (roof: Json) => (roof.stray = 1) },
  ])('refuse $name', ({ damage }) => {
    const document = writtenDocument(projectWith([NAMED_GABLE_ROOF]))
    damage(firstRoofOf(document))

    expect(failureKindOf(document)).toBe('format-rules')
  })

  it('refuse a roofs value that is not an array', () => {
    const document = writtenDocument(projectWith([NAMED_GABLE_ROOF]))
    const floors = document.floors as Json[]
    floors[0]!.roofs = { not: 'an array' }

    expect(failureKindOf(document)).toBe('format-rules')
  })
})

describe('the schema revision that adds the roofs of a floor', () => {
  it('differs from the previous revision only by the optional roofs of a floor', () => {
    const before = publishedSchema(VERSION_WITH_THE_ROOFS, REVISION_BEFORE_THE_ROOFS)
    const after = publishedSchema(VERSION_WITH_THE_ROOFS, REVISION_WITH_THE_ROOFS)

    const floor = definitionsOf(after).Floor!
    expect((floor.properties as Json).roofs).toBeDefined()
    expect(floor.required as string[]).not.toContain('roofs')
    expect(definitionsOf(after).Roof).toBeDefined()
    expect(definitionsOf(after).RoofEdge).toBeDefined()
    expect(definitionsOf(after).RoofEdgeKind).toBeDefined()
    expect(withoutTheRoofs(after)).toEqual(withoutTheAddress(before))
  })
})

describe('an empty roof list of a floor', () => {
  function firstFloorOf(document: Json): Json {
    return (document.floors as Json[])[0]!
  }

  it('is written as an absent key when the project was built with it', () => {
    expect('roofs' in firstFloorOf(writtenDocument(projectWith([])))).toBe(false)
  })

  it('is written as an absent key when a decoded document held it', () => {
    const stored = writtenDocument(projectWith())
    firstFloorOf(stored).roofs = []
    const decoded = valueOf(decodeDocument(bytesOf(stored)))
    expect(decoded.project.floors[0]?.roofs).toEqual([])

    expect('roofs' in firstFloorOf(writtenDocument(decoded.project))).toBe(false)
  })

  it('is written as an absent key when a save removes the last roof of the previous file', () => {
    const previous = encodeDocument(projectWith([NAMED_GABLE_ROOF]), undefined).bytes

    const saved = encodeDocument(projectWith([]), previous).bytes
    const document = JSON.parse(new TextDecoder().decode(saved)) as Json

    expect('roofs' in firstFloorOf(document)).toBe(false)
  })

  it('leaves no key beside an empty porch list', () => {
    const project = projectWith([])
    project.floors[0]!.porches = []
    const floor = firstFloorOf(writtenDocument(project))

    expect('roofs' in floor).toBe(false)
    expect('porches' in floor).toBe(false)
  })

  it('is not confused with the list of a floor that holds a roof, which is kept', () => {
    const floor = firstFloorOf(writtenDocument(projectWith([BARE_ROOF])))

    expect(floor.roofs).toHaveLength(1)
  })
})
