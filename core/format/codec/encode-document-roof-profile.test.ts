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
  createRoof,
  decodeDocument,
  encodeDocument,
} from '../../index'
import type { Project, Roof, RoofProfile } from '../../index'
import { HIP_KINDS, sampleRoof } from '../../roof/roof-samples-test-support'

const REVISION_WITH_THE_PROFILE = 2
const BREAK_HEIGHT_MM = 1500
const PITCH_ABOVE_THE_BREAK = 0.2
const SECOND_BREAK_HEIGHT_MM = 2500
const SECOND_PITCH_ABOVE = 0.1
const BARE_ROOF_PITCH = 1.5
const BARE_ROOF_OVERHANG_MM = 300
const BARE_ROOF_SIDE_MM = 4000

const MANSARD_PROFILE: RoofProfile = {
  breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: PITCH_ABOVE_THE_BREAK }],
}

const MANSARD_ROOF: Roof = sampleRoof(HIP_KINDS, {
  id: 'roof-mansard',
  pitch: BARE_ROOF_PITCH,
  profile: MANSARD_PROFILE,
})

const PLAIN_ROOF: Roof = sampleRoof(HIP_KINDS, { id: 'roof-plain' })

function projectWith(roof: Roof): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'floor-1' })
  floor.roofs = [roof]
  project.floors = [floor]
  return project
}

function firstRoofOf(document: Json): Json {
  const roof = (document.floors as { roofs?: Json[] }[])[0]?.roofs?.[0]
  if (roof === undefined) throw new Error('The document has no roof')
  return roof
}

function profileOf(roof: Json): Json {
  return roof.profile as Json
}

function breaksOf(roof: Json): Json[] {
  return profileOf(roof).breaks as Json[]
}

describe('a roof profile in a document', () => {
  it('is kept when the roof is created with it', () => {
    const roof = createRoof({
      edges: [
        { id: 'a', start: { x: 0, y: 0 } },
        { id: 'b', start: { x: BARE_ROOF_SIDE_MM, y: 0 } },
        { id: 'c', start: { x: BARE_ROOF_SIDE_MM, y: BARE_ROOF_SIDE_MM } },
        { id: 'd', start: { x: 0, y: BARE_ROOF_SIDE_MM } },
      ],
      pitch: BARE_ROOF_PITCH,
      overhang: BARE_ROOF_OVERHANG_MM,
      profile: MANSARD_PROFILE,
    })

    expect(roof.profile).toEqual(MANSARD_PROFILE)
  })

  it('survives an encode and a decode, written at the revision that adds it', () => {
    const project = projectWith(MANSARD_ROOF)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect(decoded.project.floors[0]?.roofs).toEqual([MANSARD_ROOF])
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_THE_PROFILE)
    expect((writtenDocument(project).meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('writes no profile key for a roof without one, and reads it back without one', () => {
    const project = projectWith(PLAIN_ROOF)

    const decoded = valueOf(decodeDocument(encodeDocument(project, undefined).bytes))

    expect('profile' in firstRoofOf(writtenDocument(project))).toBe(false)
    expect(decoded.project.floors[0]?.roofs).toEqual([PLAIN_ROOF])
    expect('profile' in decoded.project.floors[0]!.roofs![0]!).toBe(false)
  })

  it('accepts a profile with two breaks, because the limit of one is a rule and not a schema bound', () => {
    const roof: Roof = {
      ...MANSARD_ROOF,
      profile: {
        breaks: [
          { height: BREAK_HEIGHT_MM, pitchAbove: PITCH_ABOVE_THE_BREAK },
          { height: SECOND_BREAK_HEIGHT_MM, pitchAbove: SECOND_PITCH_ABOVE },
        ],
      },
    }

    expect(failureKindOf(writtenDocument(projectWith(roof)))).toBeUndefined()
  })

  it('accepts a pitchAbove of 0, which is a flat deck', () => {
    const deck: Roof = {
      ...MANSARD_ROOF,
      profile: { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0 }] },
    }

    expect(failureKindOf(writtenDocument(projectWith(deck)))).toBeUndefined()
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
    const document = writtenDocument(projectWith(MANSARD_ROOF))
    damage(firstRoofOf(document))

    expect(failureKindOf(document)).toBe('format-rules')
  })
})
