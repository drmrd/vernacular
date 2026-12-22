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
import type { Porch, Project, RoofProfile } from '../../index'
import { samplePorch } from '../../porch/porch-samples-test-support'

const REVISION_WITH_THE_PORCH_ROOF_PROFILE = 4
const LOWER_PITCH = 3
const OVERHANG_MM = 60
const BREAK_HEIGHT_MM = 600
const SECOND_BREAK_HEIGHT_MM = 1200
const SECOND_PITCH_ABOVE = 0.1

const DECK_PROFILE: RoofProfile = { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0 }] }

function porchWith(profile?: RoofProfile): Porch {
  return samplePorch({
    roof: {
      pitch: LOWER_PITCH,
      overhang: OVERHANG_MM,
      ...(profile === undefined ? {} : { profile }),
    },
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

function porchRoofOf(document: Json): Json {
  const porch = (document.floors as { porches?: Json[] }[])[0]?.porches?.[0]
  if (porch === undefined) throw new Error('The document has no porch')
  return porch.roof as Json
}

function profileOf(roof: Json): Json {
  return roof.profile as Json
}

function breaksOf(roof: Json): Json[] {
  return profileOf(roof).breaks as Json[]
}

describe('a porch roof profile in a document', () => {
  it('survives an encode and a decode, written at the revision that adds it', () => {
    const porch = porchWith(DECK_PROFILE)
    const project = projectWith(porch)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.porches?.[0]?.roof).toStrictEqual(porch.roof)
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_PORCH_ROOF_PROFILE)
    expect((writtenDocument(project).meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('writes no profile key for a porch roof without one, and reads it back without one', () => {
    const porch = porchWith()
    const project = projectWith(porch)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect('profile' in porchRoofOf(writtenDocument(project))).toBe(false)
    expect(decoded.project.floors[0]?.porches?.[0]?.roof).toStrictEqual(porch.roof)
  })

  it('accepts a profile with two breaks, because the limit of one is a rule and not a schema bound', () => {
    const profile: RoofProfile = {
      breaks: [
        { height: BREAK_HEIGHT_MM, pitchAbove: 0 },
        { height: SECOND_BREAK_HEIGHT_MM, pitchAbove: SECOND_PITCH_ABOVE },
      ],
    }

    expect(failureKindOf(writtenDocument(projectWith(porchWith(profile))))).toBeUndefined()
  })

  it('accepts a pitchAbove of 0, which is a flat deck', () => {
    expect(failureKindOf(writtenDocument(projectWith(porchWith(DECK_PROFILE))))).toBeUndefined()
  })

  it.each([
    {
      name: 'an unknown key in the profile',
      damage: (roof: Json) => (profileOf(roof).stray = 1),
    },
    {
      name: 'an unknown key in a break',
      damage: (roof: Json) => (breaksOf(roof)[0]!.stray = 1),
    },
    {
      name: 'a break with no pitchAbove',
      damage: (roof: Json) => delete breaksOf(roof)[0]!.pitchAbove,
    },
    {
      name: 'a break with no height',
      damage: (roof: Json) => delete breaksOf(roof)[0]!.height,
    },
    {
      name: 'a break height of 0',
      damage: (roof: Json) => (breaksOf(roof)[0]!.height = 0),
    },
    {
      name: 'a negative break height',
      damage: (roof: Json) => (breaksOf(roof)[0]!.height = -1),
    },
    {
      name: 'a negative pitchAbove',
      damage: (roof: Json) => (breaksOf(roof)[0]!.pitchAbove = -0.1),
    },
    {
      name: 'an empty list of breaks',
      damage: (roof: Json) => (profileOf(roof).breaks = []),
    },
  ])('is refused with $name', ({ damage }) => {
    const document = writtenDocument(projectWith(porchWith(DECK_PROFILE)))
    damage(porchRoofOf(document))

    expect(failureKindOf(document)).toBe('format-rules')
  })
})
