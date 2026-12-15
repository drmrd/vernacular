import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { translatePoint } from '../geometry/point'
import type { Roof } from '../model/roof'
import type { Project } from '../model/types'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { joinedLinesOf, ofKind } from './joined-roof-lines-test-support'
import { joinedEavesOf } from './joined-roof-eaves-test-support'
import { wallsOf } from './joined-gable-end-walls-test-support'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  placedOf,
  SAMPLE_CEILING_HEIGHT_MM,
} from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { roofFootprint } from './roof-body'
import { deriveRoofGeometry } from './roof-geometry'
import { roofArbitrary, SLOW_PROPERTY_TIMEOUT_MS } from './roof-arbitraries-test-support'
import { GABLE_KINDS, SHED_KINDS, sampleRoof } from './roof-samples-test-support'
import { othersOf, visibleFacesOf } from './visible-roof-faces-test-support'

const ALONE_SEED = 2026121403
const ALONE_RUNS = 100
const SAMPLE_SHIFT_MM = 20000
const RANDOM_SHIFT_MM = 200000
const MOVED_ID = 'roof-moved'
const FLOOR = { defaultCeilingHeight: SAMPLE_CEILING_HEIGHT_MM }

type Plan = Pick<Project, 'floors'>

const SAMPLES: ReadonlyArray<{ name: string; roof: Roof }> = [
  { name: 'hip', roof: sampleRoof() },
  { name: 'gable', roof: sampleRoof(GABLE_KINDS) },
  { name: 'shed', roof: sampleRoof(SHED_KINDS) },
]

function movedInX(roof: Roof, distance: number): Roof {
  return {
    ...roof,
    id: MOVED_ID,
    outline: roof.outline.map((edge) => ({
      ...edge,
      start: translatePoint(edge.start, { x: distance, y: 0 }),
    })),
  }
}

function joinedGeometryOf(project: Plan, roofId: string) {
  const placed = placedOf(project, roofId)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

function expectJoinedAsAlone(roof: Roof, others: Roof[]): void {
  const project = oneStory([roof, ...others])
  expect(joinedGeometryOf(project, roof.id)).toEqual(deriveRoofGeometry(roof, FLOOR))
}

/** Skips a random roof that the roof rules reject, which has no placed body. */
function expectJoinedAsAloneIfAccepted(roof: Roof, others: Roof[]): void {
  fc.pre(placedRoofBodies(oneStory([roof])).length === 1)
  expectJoinedAsAlone(roof, others)
}

describe('deriveJoinedRoofGeometry of the cross gable pair', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])

  it.each([mainRoof().id, crossGableRoof().id])(
    'holds the joined parts of the roof %s and its own footprint and plate height',
    (roofId) => {
      const placed = placedOf(project, roofId)
      const geometry = joinedGeometryOf(project, roofId)
      const eaves = joinedEavesOf(project, roofId)

      expect(geometry.roofId).toBe(roofId)
      expect(geometry.faces).toEqual(visibleFacesOf(project, roofId))
      expect(geometry.lines).toEqual(joinedLinesOf(project, roofId))
      expect(geometry.gableEndWalls).toEqual(wallsOf(project, roofId))
      expect(geometry.soffits).toEqual(eaves.soffits)
      expect(geometry.fascias).toEqual(eaves.fascias)
      expect(geometry.eaveEnds).toEqual(eaves.eaveEnds)
      expect(geometry.footprint).toEqual(roofFootprint(placed.body.roof))
      expect(geometry.plateHeight).toBe(placed.body.plateHeight)
    },
  )

  it('gives two valleys and one gable-end wall across both geometries', () => {
    const geometries = [mainRoof().id, crossGableRoof().id].map((id) =>
      joinedGeometryOf(project, id),
    )

    expect(geometries.flatMap(({ lines }) => ofKind(lines, 'valley'))).toHaveLength(2)
    expect(geometries.flatMap(({ gableEndWalls }) => gableEndWalls)).toHaveLength(1)
  })
})

describe.each(SAMPLES)('deriveJoinedRoofGeometry of a $name roof', ({ roof }) => {
  it('gives the geometry of deriveRoofGeometry with no other body', () => {
    expectJoinedAsAlone(roof, [])
  })

  it('gives the geometry of deriveRoofGeometry with another body that does not overlap', () => {
    expectJoinedAsAlone(roof, [movedInX(crossGableRoof(), SAMPLE_SHIFT_MM)])
  })
})

describe('deriveJoinedRoofGeometry of random roofs', () => {
  const options = { numRuns: ALONE_RUNS, seed: ALONE_SEED }

  it(
    'gives the geometry of deriveRoofGeometry with no other body',
    () => {
      fc.assert(
        fc.property(roofArbitrary, (roof) => expectJoinedAsAloneIfAccepted(roof, [])),
        options,
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )

  it(
    'gives the geometry of deriveRoofGeometry with another body 200,000 mm away',
    () => {
      fc.assert(
        fc.property(roofArbitrary, (roof) =>
          expectJoinedAsAloneIfAccepted(roof, [movedInX(crossGableRoof(), RANDOM_SHIFT_MM)]),
        ),
        options,
      )
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
