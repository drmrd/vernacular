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
import type { Porch, PorchCheekWalls, Project } from '../../index'
import { sampleFlight, samplePorch } from '../../porch/porch-samples-test-support'

const REVISION_WITH_CHEEK_WALLS = 13
const FRONT_STEPS_POSITION_MM = 3000
const SIDE_STEPS_POSITION_MM = 1200
const SLOPED_WALLS: PorchCheekWalls = { top: 'sloped', height: 200, thickness: 200 }
const LEVEL_WALLS: PorchCheekWalls = { top: 'level', height: 0, thickness: 300 }

/** A porch with a stone flight between sloped walls and a wood flight between level ones. */
function walledPorch(): Porch {
  const front = sampleFlight('front-steps', 'south', FRONT_STEPS_POSITION_MM)
  const side = sampleFlight('side-steps', 'east', SIDE_STEPS_POSITION_MM)
  return samplePorch({
    steps: [
      { ...front, material: 'stone', cheekWalls: SLOPED_WALLS },
      { ...side, material: 'wood', cheekWalls: LEVEL_WALLS },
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

function firstFlightIn(document: Json): Json {
  const porch = (document.floors as { porches?: Json[] }[])[0]?.porches?.[0]
  const flight = (porch?.steps as Json[] | undefined)?.[0]
  if (flight === undefined) throw new Error('The document has no flight of porch steps')
  return flight
}

function cheekWallsIn(flight: Json): Json {
  return flight.cheekWalls as Json
}

describe('the cheek walls of a flight of porch steps in a document', () => {
  it('survive an encode and a decode, sloped on stone steps and level on wood ones', () => {
    const porch = walledPorch()

    expect(roundTripped(porch)).toStrictEqual(porch)
  })

  it('are written at the revision that adds them, or a later one', () => {
    const document = writtenDocument(projectWith(walledPorch()))

    expect(firstFlightIn(document).cheekWalls).toStrictEqual(SLOPED_WALLS)
    expect(CURRENT_SCHEMA_REVISION).toBeGreaterThanOrEqual(REVISION_WITH_CHEEK_WALLS)
    expect((document.meta as Json).schemaRevision).toBe(CURRENT_SCHEMA_REVISION)
  })

  it('write no key for a flight that has none, and are read back without one', () => {
    const porch = samplePorch()

    const document = writtenDocument(projectWith(porch))

    expect(firstFlightIn(document)).not.toHaveProperty('cheekWalls')
    expect(roundTripped(porch)).toStrictEqual(porch)
  })

  it.each<{ name: string; damage: (flight: Json) => void }>([
    { name: 'a top of "raked"', damage: (flight) => (cheekWallsIn(flight).top = 'raked') },
    { name: 'no top', damage: (flight) => delete cheekWallsIn(flight).top },
    { name: 'no height', damage: (flight) => delete cheekWallsIn(flight).height },
    { name: 'no thickness', damage: (flight) => delete cheekWallsIn(flight).thickness },
    { name: 'a height in text', damage: (flight) => (cheekWallsIn(flight).height = '200') },
    { name: 'true in place of the walls', damage: (flight) => (flight.cheekWalls = true) },
    { name: 'an unknown key in the walls', damage: (flight) => (cheekWallsIn(flight).batter = 10) },
  ])('are refused with $name', ({ damage }) => {
    const document = writtenDocument(projectWith(walledPorch()))
    expect(failureKindOf(document)).toBeUndefined()

    damage(firstFlightIn(document))

    expect(failureKindOf(document)).toBe('format-rules')
  })
})
