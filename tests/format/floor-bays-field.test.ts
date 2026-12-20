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
  createTolerantValidator,
  decodeDocument,
  encodeDocument,
} from '../../core'
import type { Project } from '../../core'
import type { Bay } from '../../core/model/bay'
import { checkCurrentSchema } from '../../core/format/current-schema'
import { sampleBay } from '../../core/bay/bay-test-support'
import { schemaPath } from '../../scripts/schema/build-schema.mjs'
import {
  definitionsOf,
  failureKindOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  withSortedRequired,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_THE_BAYS = 19
const REVISION_WITH_THE_BAYS = 5
const FLOOR_ID = 'floor-1'
const EXTENSION_NAMESPACE = 'com.example'
const UNKNOWN_KEY = 'x-unknown-probe'
const BAY_DEFINITIONS = ['Bay', 'BayFacet', 'BayFacetWindow', 'BayGlazing']

/** The newest published revision of the version that is older than the one that adds the bays. */
function revisionBeforeTheBays(): number {
  const folder = schemaPath(VERSION_WITH_THE_BAYS, REVISION_WITH_THE_BAYS).replace(
    /revision-\d+.*$/,
    '',
  )
  const revisions = readdirSync(folder)
    .map((name) => /^revision-(\d+)$/.exec(name)?.[1])
    .filter((digits): digits is string => digits !== undefined)
    .map(Number)
    .filter((revision) => revision < REVISION_WITH_THE_BAYS)
  return Math.max(...revisions)
}

const STORED_BAY: Bay = sampleBay({
  id: 'bay-stored',
  endSideAngle: 60,
  support: 'bracket',
  headHeight: 2100,
  wallThickness: 200,
  facets: [
    {
      window: {
        type: 'casement-window',
        width: 500,
        height: 1200,
        sillHeight: 700,
        offset: -20,
        extensions: { [EXTENSION_NAMESPACE]: { note: 'window' } },
      },
      extensions: { [EXTENSION_NAMESPACE]: { note: 'facet' } },
    },
    {},
    { window: { type: 'double-hung-window', height: 1500, sillHeight: 600 } },
  ],
  extensions: { [EXTENSION_NAMESPACE]: { note: 'kept' } },
})

function projectWith(bays?: Bay[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: FLOOR_ID })
  if (bays !== undefined) floor.bays = bays
  project.floors = [floor]
  return project
}

function firstFloorOf(document: Json): Json {
  const floor = (document.floors as Json[])[0]
  if (floor === undefined) throw new Error('The document has no floor')
  return floor
}

function firstBayOf(document: Json): Json {
  const bay = (firstFloorOf(document).bays as Json[] | undefined)?.[0]
  if (bay === undefined) throw new Error('The document has no bay')
  return bay
}

function withoutTheBays(schema: Json): Json {
  const copy = structuredClone(schema)
  const definitions = definitionsOf(copy)
  for (const name of BAY_DEFINITIONS) delete definitions[name]
  delete (definitions.Floor!.properties as Json).bays
  delete copy.$id
  return withSortedRequired(copy) as Json
}

describe('the bays of a floor', () => {
  it('survive an encode and a decode, and the written bytes name the revision of this build', () => {
    const project = projectWith([STORED_BAY])

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.bays).toEqual([STORED_BAY])
    expect(decoded.project.floors).toEqual(project.floors)
    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('are written by a build of revision 5 or later of this version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBe(VERSION_WITH_THE_BAYS)
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_BAYS)
  })

  it('keep a facet with no window as a blank entry', () => {
    const decoded = valueOf(
      decodeDocument(encodeDocument(projectWith([STORED_BAY]), undefined).bytes),
    )

    expect(decoded.project.floors[0]?.bays?.[0]?.facets?.[1]).toEqual({})
  })

  it('keep an unknown key on a bay, on a facet entry, and on a window setting', () => {
    const document = writtenDocument(projectWith([STORED_BAY]))
    const bay = firstBayOf(document)
    const [facet] = bay.facets as Json[]
    bay[UNKNOWN_KEY] = { carrier: 'bay' }
    facet![UNKNOWN_KEY] = { carrier: 'facet' }
    ;(facet!.window as Json)[UNKNOWN_KEY] = { carrier: 'window' }
    metaOf(document).schemaRevision = HIGHER_REVISION

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    const kept = firstBayOf(writtenDocument(decoded.project))
    const [keptFacet] = kept.facets as Json[]
    expect(kept[UNKNOWN_KEY]).toEqual({ carrier: 'bay' })
    expect(keptFacet![UNKNOWN_KEY]).toEqual({ carrier: 'facet' })
    expect((keptFacet!.window as Json)[UNKNOWN_KEY]).toEqual({ carrier: 'window' })
  })

  it('load from a document that has none, with no bays key and no migration', () => {
    const document = writtenDocument(projectWith())
    expect('bays' in firstFloorOf(document)).toBe(false)

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect('bays' in decoded.project.floors[0]!).toBe(false)
    expect('bays' in firstFloorOf(writtenDocument(decoded.project))).toBe(false)
  })

  it('load from a document of the previous revision with no migration', () => {
    const document = writtenDocument(projectWith())
    metaOf(document).schemaRevision = revisionBeforeTheBays()

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect(decoded.project.floors[0]?.bays).toBeUndefined()
  })

  it('write a built empty list as an absent key', () => {
    expect('bays' in firstFloorOf(writtenDocument(projectWith([])))).toBe(false)
  })

  it('write no bays key when a save removes the last bay of the previous file', () => {
    const previous = encodeDocument(projectWith([STORED_BAY]), undefined).bytes

    const saved = encodeDocument(projectWith([]), previous).bytes
    const document = JSON.parse(new TextDecoder().decode(saved)) as Json

    expect('bays' in firstFloorOf(document)).toBe(false)
  })

  it('are read by the validators of the previous revision in tolerant mode, and kept', () => {
    const document = writtenDocument(projectWith([STORED_BAY]))
    const previous = publishedSchema(VERSION_WITH_THE_BAYS, revisionBeforeTheBays())

    const result = createTolerantValidator(previous)(document)

    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(firstFloorOf(document).bays).toEqual([STORED_BAY])
  })

  it('are checked strictly, and the check names a bay that lacks its host wall', () => {
    const document = writtenDocument(projectWith([STORED_BAY]))
    expect(checkCurrentSchema(document, 'strict')).toEqual([])
    delete firstBayOf(document).hostWallId

    const faults = checkCurrentSchema(document, 'strict')

    const missing = faults.find((fault) => fault.rule === 'required')
    expect(missing?.path).toBe('/floors/0/bays/0')
    expect(missing?.message).toContain('hostWallId')
  })

  it.each([
    {
      name: 'a side other than positive or negative',
      damage: (bay: Json) => (bay.side = 'left'),
    },
    {
      name: 'a support other than a bracket',
      damage: (bay: Json) => (bay.support = 'corbel'),
    },
    {
      name: 'a width written as text',
      damage: (bay: Json) => (bay.width = 'wide'),
    },
    {
      name: 'a window setting without a height',
      damage: (bay: Json) => delete ((bay.facets as Json[])[0]!.window as Json).height,
    },
    {
      name: 'a default window without a jamb',
      damage: (bay: Json) => delete (bay.glazing as Json).jamb,
    },
  ])('refuse $name', ({ damage }) => {
    const document = writtenDocument(projectWith([STORED_BAY]))
    damage(firstBayOf(document))

    expect(failureKindOf(document)).toBe('format-rules')
  })
})

describe('the schema revision that adds the bays of a floor', () => {
  it('differs from the previous revision only by the optional bays of a floor', () => {
    const after = publishedSchema(VERSION_WITH_THE_BAYS, REVISION_WITH_THE_BAYS)
    const before = publishedSchema(VERSION_WITH_THE_BAYS, revisionBeforeTheBays())

    const floor = definitionsOf(after).Floor!
    expect((floor.properties as Json).bays).toBeDefined()
    expect(floor.required as string[]).not.toContain('bays')
    for (const name of BAY_DEFINITIONS) expect(definitionsOf(after)[name], name).toBeDefined()
    expect(withoutTheBays(after)).toEqual(withoutTheAddress(before))
  })
})

describe('the bay definitions of the schema', () => {
  const definitions = () =>
    definitionsOf(publishedSchema(VERSION_WITH_THE_BAYS, REVISION_WITH_THE_BAYS))

  it('require the host, the place, and the size of a bay and leave the angles and the windows optional', () => {
    const { required } = definitions().Bay! as { required: string[] }

    expect([...required].sort()).toEqual(
      ['depth', 'hostWallId', 'id', 'position', 'side', 'type', 'width'].sort(),
    )
  })

  it('give a facet entry an optional window and an optional extensions value', () => {
    const facet = definitions().BayFacet!

    expect(Object.keys(facet.properties as Json).sort()).toEqual(['extensions', 'window'])
    expect(facet.required ?? []).toEqual([])
  })

  it('require the type, the height, and the sill height of a window setting', () => {
    const { required } = definitions().BayFacetWindow! as { required: string[] }

    expect([...required].sort()).toEqual(['height', 'sillHeight', 'type'])
  })
})
