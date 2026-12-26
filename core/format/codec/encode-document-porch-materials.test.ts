// @vitest-environment node
import { describe, expect, it } from 'vitest'
import type { Json } from '../../../tests/fixtures/projects/versions/fixture-documents'
import {
  failureKindOf,
  valueOf,
  writtenDocument,
} from '../../../tests/format/schema-revision-test-support'
import {
  CURRENT_SCHEMA_REVISION,
  createEmptyProject,
  createFloor,
  decodeDocument,
  encodeDocument,
} from '../../index'
import type { Porch, Project } from '../../index'
import { sampleFlight, samplePorch } from '../../porch/porch-samples-test-support'

const REVISION_WITH_PORCH_MATERIALS = 13
const FRONT_STEPS_POSITION_MM = 3000
const SIDE_STEPS_POSITION_MM = 1200

function porchOf(deckMaterial?: string, flightMaterial?: string): Porch {
  const front = sampleFlight('front-steps', 'south', FRONT_STEPS_POSITION_MM)
  return samplePorch({
    ...(deckMaterial === undefined ? {} : { deckMaterial }),
    steps: [
      { ...front, ...(flightMaterial === undefined ? {} : { material: flightMaterial }) },
      sampleFlight('side-steps', 'east', SIDE_STEPS_POSITION_MM),
    ],
  })
}

function projectWith(porch: Porch): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'floor-1' })
  floor.porches = [porch]
  project.floors = [floor]
  return project
}

function roundTripped(porch: Porch): Porch | undefined {
  const { bytes } = encodeDocument(projectWith(porch), undefined)
  return valueOf(decodeDocument(bytes)).project.floors[0]?.porches?.[0]
}

function porchIn(document: Json): Json {
  const porch = (document.floors as { porches?: Json[] }[])[0]?.porches?.[0]
  if (porch === undefined) throw new Error('The document has no porch')
  return porch
}

function firstFlightIn(document: Json): Json {
  return (porchIn(document).steps as Json[])[0]!
}

describe('the materials of a porch in a document', () => {
  it('survive an encode and a decode, with a flight that stores none', () => {
    const porch = porchOf('masonry', 'masonry')

    expect(roundTripped(porch)).toStrictEqual(porch)
  })

  it('are written on the porch and its flight, at the revision that adds them', () => {
    const document = writtenDocument(projectWith(porchOf('masonry', 'masonry')))
    const [first, second] = porchIn(document).steps as Json[]

    expect(porchIn(document).deckMaterial).toBe('masonry')
    expect(first?.material).toBe('masonry')
    expect(second).not.toHaveProperty('material')
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_PORCH_MATERIALS)
    expect((document.meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('write no key for a porch that stores none, and are read back without one', () => {
    const porch = porchOf()
    const document = writtenDocument(projectWith(porch))

    expect(porchIn(document)).not.toHaveProperty('deckMaterial')
    expect(firstFlightIn(document)).not.toHaveProperty('material')
    expect(roundTripped(porch)).toStrictEqual(porch)
  })

  it.each(['invented-material', ''])('keep the id "%s", which this build does not know', (id) => {
    const porch = porchOf(id, id)

    expect(roundTripped(porch)).toStrictEqual(porch)
  })

  it.each([
    { name: 'a numeric deck material', owner: porchIn, key: 'deckMaterial', value: 7 },
    { name: 'a null deck material', owner: porchIn, key: 'deckMaterial', value: null },
    { name: 'an object as deck material', owner: porchIn, key: 'deckMaterial', value: {} },
    { name: 'a numeric flight material', owner: firstFlightIn, key: 'material', value: 7 },
    { name: 'a list as flight material', owner: firstFlightIn, key: 'material', value: [] },
  ])('are accepted as text and refused as $name', ({ owner, key, value }) => {
    const document = writtenDocument(projectWith(porchOf('masonry', 'masonry')))
    expect(failureKindOf(document)).toBeUndefined()

    owner(document)[key] = value

    expect(failureKindOf(document)).toBe('format-rules')
  })
})
