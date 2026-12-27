// @vitest-environment node
// Pure byte/zip logic; node aligns Uint8Array realms with the fflate-backed codec.
import { describe, expect, it } from 'vitest'
import { HIGHER_REVISION, bytesOf, metaOf } from '../fixtures/projects/versions/fixture-documents'
import type { Json } from '../fixtures/projects/versions/fixture-documents'
import {
  CURRENT_SCHEMA_VERSION,
  createTolerantValidator,
  decodeDocument,
  encodeDocument,
  type Porch,
  type Project,
} from '../../core'
import { houseFloor, houseProject } from '../../core/bay/bay-house-test-support'
import { SKEWED_BOX } from '../../core/bay/bay-two-depths-face-test-support'
import { checkCurrentSchema } from '../../core/format/current-schema'
import { walled } from '../../core/porch/porch-cheek-walls-test-support'
import { PORCH_GUTTER, withPorchGutters } from '../../core/porch/porch-gutter-samples-test-support'
import {
  definitionsOf,
  publishedSchema,
  valueOf,
  withoutTheAddress,
  writtenDocument,
} from './schema-revision-test-support'

const REVISION_WITH_THE_FIELDS = 13
const REVISION_BEFORE_THE_FIELDS = 12

/** Each definition with the optional fields that the revision adds to it. */
const ADDED_FIELDS: [definition: string, fields: string[]][] = [
  ['Porch', ['deckMaterial']],
  ['PorchSteps', ['material', 'cheekWalls']],
  ['PorchEdge', ['gutter']],
  ['Bay', ['endDepth']],
]
const ADDED_DEFINITIONS = ['PorchCheekWalls', 'PorchCheekWallTop']

/** A porch on a stone deck, with a stone flight between cheek walls and a gutter on its front. */
const PORCH: Porch = withPorchGutters(walled({}, { deckMaterial: 'stone' }), {
  south: PORCH_GUTTER,
})
const FLOOR = houseFloor([SKEWED_BOX.bay], { porches: [PORCH] })

function house(): Project {
  return houseProject(FLOOR)
}

function floorOf(document: Json): Json {
  return (document.floors as Json[])[0] ?? {}
}

/** What the document holds for the porch and the bay. */
function partsOf(document: Json) {
  const { porches, bays } = floorOf(document)
  return { porches, bays }
}

describe('one file with a stone porch, cheek walls, a porch gutter, and a skewed bay', () => {
  it('reads back as it was written, twice over, with nothing the format refuses', () => {
    const { bytes } = encodeDocument(house(), undefined)

    const decoded = valueOf(decodeDocument(bytes))

    expect(checkCurrentSchema(writtenDocument(house()), 'strict')).toEqual([])
    expect(decoded.savedByNewerBuild).toBe(false)
    expect(decoded.project.floors).toEqual([FLOOR])
    expect(encodeDocument(decoded.project, bytes).bytes).toEqual(bytes)
  })

  it('is read by the validators of the revision before, and keeps every field', () => {
    const document = writtenDocument(house())
    const before = publishedSchema(CURRENT_SCHEMA_VERSION, REVISION_BEFORE_THE_FIELDS)

    const result = createTolerantValidator(before)(document)

    expect(result).toMatchObject({ valid: true, errors: [] })
    expect(partsOf(document)).toEqual({ porches: [PORCH], bays: [SKEWED_BOX.bay] })
  })

  it('says so and keeps every field when a newer build saved it with one more key', () => {
    const document = writtenDocument(house())
    metaOf(document).schemaRevision = HIGHER_REVISION
    floorOf(document)['x-later'] = 'kept'

    const decoded = valueOf(decodeDocument(bytesOf(document)))

    expect(decoded.savedByNewerBuild).toBe(true)
    expect(decoded.project.floors).toEqual([{ ...FLOOR, ['x-later']: 'kept' }])
  })
})

describe('the schema revision that adds these fields', () => {
  it('differs from the revision before only by them, and requires none', () => {
    const before = publishedSchema(CURRENT_SCHEMA_VERSION, REVISION_BEFORE_THE_FIELDS)
    const after = publishedSchema(CURRENT_SCHEMA_VERSION, REVISION_WITH_THE_FIELDS)
    const definitions = definitionsOf(after)

    for (const [name, fields] of ADDED_FIELDS) {
      const properties = definitions[name]!.properties as Json
      expect(Object.keys(properties), name).toEqual(expect.arrayContaining(fields))
      for (const field of fields) delete properties[field]
    }
    for (const name of ADDED_DEFINITIONS) delete definitions[name]

    expect(withoutTheAddress(after)).toEqual(withoutTheAddress(before))
  })
})
