// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { HIGHER_REVISION, bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import {
  CURRENT_SCHEMA_REVISION,
  DEFAULT_CHIMNEY_DEPTH_MM,
  DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM,
  DEFAULT_CHIMNEY_WIDTH_MM,
  createChimney,
  createEmptyProject,
  createFloor,
  createTolerantValidator,
  decodeDocument,
  encodeDocument,
} from '../../core'
import type { Chimney, Project } from '../../core'
import { checkCurrentSchema } from '../../core/format/current-schema'
import {
  definitionsOf,
  publishedSchema,
  valueOf,
  withSortedRequired,
  writtenDocument,
} from './schema-revision-test-support'

const VERSION_WITH_THE_CHIMNEY_STACKS = 18
const REVISION_WITH_THE_CHIMNEY_STACKS = 4
const REVISION_BEFORE_THE_CHIMNEY_STACKS = 3
const FLOOR_ID = 'floor-1'
const STACK_ID = 'chimney-1'
const STACK_X_MM = 4200
const STACK_Y_MM = 1800
const STACK_WIDTH_MM = 900
const STACK_DEPTH_MM = 500
const STACK_ROTATION_RAD = 0.5
const STACK_HEIGHT_ABOVE_ROOF_MM = 1100
const EXTENSION_NAMESPACE = 'com.example'
const UNKNOWN_KEY = 'x-unknown-probe'

const STORED_STACK: Chimney = createChimney({
  id: STACK_ID,
  position: { x: STACK_X_MM, y: STACK_Y_MM },
  baseFloorId: FLOOR_ID,
  width: STACK_WIDTH_MM,
  depth: STACK_DEPTH_MM,
  rotation: STACK_ROTATION_RAD,
  heightAboveRoof: STACK_HEIGHT_ABOVE_ROOF_MM,
})

function projectWith(chimneys?: Chimney[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR_ID })]
  return chimneys === undefined ? project : { ...project, chimneys }
}

function firstStackOf(document: Json): Json {
  const stack = (document.chimneys as Json[] | undefined)?.[0]
  if (stack === undefined) throw new Error('The document has no chimney stack')
  return stack
}

function withoutTheChimneyStacks(schema: Json): unknown {
  const copy = structuredClone(schema)
  delete copy.$id
  delete (copy.properties as Json).chimneys
  delete definitionsOf(copy).Chimney
  return withSortedRequired(copy)
}

function withoutTheAddress(schema: Json): unknown {
  const copy = structuredClone(schema)
  delete copy.$id
  return withSortedRequired(copy)
}

describe('the chimney stacks of a project', () => {
  it('survive an encode and a decode, and the written bytes name the current revision', () => {
    const project = projectWith([STORED_STACK])

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.chimneys).toEqual([STORED_STACK])
    expect(metaOf(writtenDocument(project)).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('keep the extensions of a stack through an encode and a decode', () => {
    const withExtensions = {
      ...STORED_STACK,
      extensions: { [EXTENSION_NAMESPACE]: { note: 'kept' } },
    }

    const decoded = valueOf(
      decodeDocument(encodeDocument(projectWith([withExtensions]), undefined).bytes),
    )

    expect(decoded.project.chimneys).toEqual([withExtensions])
    expect(firstStackOf(writtenDocument(decoded.project))).toEqual(withExtensions)
  })

  it('keep an unknown key of a stack when a newer revision wrote the document', () => {
    const document = writtenDocument(projectWith([STORED_STACK]))
    firstStackOf(document)[UNKNOWN_KEY] = { carrier: STACK_ID }
    metaOf(document).schemaRevision = HIGHER_REVISION

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.project.chimneys).toEqual([
      { ...STORED_STACK, [UNKNOWN_KEY]: { carrier: STACK_ID } },
    ])
    expect(firstStackOf(writtenDocument(decoded.project))[UNKNOWN_KEY]).toEqual({
      carrier: STACK_ID,
    })
  })

  it('load from a document that has none, with no chimneys key and no migration', () => {
    const document = writtenDocument(projectWith())
    expect('chimneys' in document).toBe(false)

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.migratedFrom).toBeUndefined()
    expect('chimneys' in decoded.project).toBe(false)
    expect('chimneys' in writtenDocument(decoded.project)).toBe(false)
  })

  it('write a built empty list as an absent key', () => {
    expect('chimneys' in writtenDocument(projectWith([]))).toBe(false)
  })

  it('write a decoded empty list as an absent key', () => {
    const stored = writtenDocument(projectWith())
    stored.chimneys = []
    const decoded = valueOf(decodeDocument(bytesOf(stored)))
    expect(decoded.project.chimneys).toEqual([])

    expect('chimneys' in writtenDocument(decoded.project)).toBe(false)
  })

  it('load a document written from an empty list with no chimneys key', () => {
    const written = encodeDocument(projectWith([]), undefined).bytes

    const reloaded = valueOf(decodeDocument(written))

    expect('chimneys' in reloaded.project).toBe(false)
  })

  it('write no chimneys key when a save removes the last stack of the previous file', () => {
    const previous = encodeDocument(projectWith([STORED_STACK]), undefined).bytes

    const saved = encodeDocument(projectWith([]), previous).bytes
    const document = JSON.parse(new TextDecoder().decode(saved)) as Json

    expect('chimneys' in document).toBe(false)
  })

  it('are read by the validators of the previous revision in tolerant mode, and kept', () => {
    const document = writtenDocument(projectWith([STORED_STACK]))
    const previous = publishedSchema(
      VERSION_WITH_THE_CHIMNEY_STACKS,
      REVISION_BEFORE_THE_CHIMNEY_STACKS,
    )

    const result = createTolerantValidator(previous)(document)

    expect(result.errors).toEqual([])
    expect(result.valid).toBe(true)
    expect(document.chimneys).toEqual([STORED_STACK])
  })

  it('are checked strictly, and the check names a stack that lacks its base floor', () => {
    const document = writtenDocument(projectWith([STORED_STACK]))
    expect(checkCurrentSchema(document, 'strict')).toEqual([])
    delete firstStackOf(document).baseFloorId

    const faults = checkCurrentSchema(document, 'strict')

    const missing = faults.find((fault) => fault.rule === 'required')
    expect(missing?.path).toBe('/chimneys/0')
    expect(missing?.message).toContain('baseFloorId')
  })
})

describe('createChimney', () => {
  it('gives a stack of the default size and height, with no rotation and a new id', () => {
    const position = { x: STACK_X_MM, y: STACK_Y_MM }

    const first = createChimney({ position, baseFloorId: FLOOR_ID })
    const second = createChimney({ position, baseFloorId: FLOOR_ID })

    expect(first).toMatchObject({
      position,
      baseFloorId: FLOOR_ID,
      width: DEFAULT_CHIMNEY_WIDTH_MM,
      depth: DEFAULT_CHIMNEY_DEPTH_MM,
      rotation: 0,
      heightAboveRoof: DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM,
    })
    expect(first.id).not.toBe('')
    expect(first.id).not.toBe(second.id)
  })

  it('uses 610 by 610 millimeters and 914 millimeters above the roof by default', () => {
    expect(DEFAULT_CHIMNEY_WIDTH_MM).toBe(610)
    expect(DEFAULT_CHIMNEY_DEPTH_MM).toBe(610)
    expect(DEFAULT_CHIMNEY_HEIGHT_ABOVE_ROOF_MM).toBe(914)
  })
})

describe('the schema revision that adds the chimney stacks', () => {
  it('differs from the previous revision only by the chimney stacks', () => {
    const current = publishedSchema(
      VERSION_WITH_THE_CHIMNEY_STACKS,
      REVISION_WITH_THE_CHIMNEY_STACKS,
    )
    const previous = publishedSchema(
      VERSION_WITH_THE_CHIMNEY_STACKS,
      REVISION_BEFORE_THE_CHIMNEY_STACKS,
    )

    expect(definitionsOf(current).Chimney).toBeDefined()
    expect((current.properties as Json).chimneys).toBeDefined()
    expect(current.required as string[]).not.toContain('chimneys')
    expect(withoutTheChimneyStacks(current)).toEqual(withoutTheAddress(previous))
  })
})
