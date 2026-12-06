import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { clipConvexPolygon, halfPlaneLeftOf } from '../geometry/convex-clip'
import { polygonArea, polygonPerimeter } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import {
  multiBentEaveRoofArbitrary,
  roofArbitrary,
  SLOW_PROPERTY_TIMEOUT_MS,
} from './roof-arbitraries-test-support'
import { nextEdge, roofBody, roofFootprint } from './roof-body'
import { roofEaves, type RoofEaves, type RoofFascia, type RoofSoffit } from './roof-eaves'
import { DEFAULT_ROOF_THICKNESS_MM, roofThickness } from './roof-thickness'
import { GABLE_KINDS, HIP_KINDS, isSamePointSet, sampleRoof } from './roof-samples-test-support'
import type { Roof } from '../model/roof'

const FLOOR = { defaultCeilingHeight: 2438 }
const SOFFIT_HEIGHT_MM = 2300
const FASCIA_TOP_MM = 2500
const RUNS = 300
const MULTI_BEND_RUNS = 300
const CONVEX_SEED = 20261207
const BENT_EAVE_SEED = 20261208
/** Each clip may move a corner by the length tolerance, so the areas agree within it along the perimeter. */
const AREA_SLACK_MM = LENGTH_TOLERANCE_MM

function eavesOf(roof: Roof): RoofEaves {
  return roofEaves(roofBody(roof, FLOOR))
}

function soffitOn(eaves: RoofEaves, edgeId: string): RoofSoffit {
  const soffit = eaves.soffits.find((candidate) => candidate.edgeId === edgeId)
  if (soffit === undefined) throw new Error(`no soffit on edge ${edgeId}`)
  return soffit
}

function fasciaOn(eaves: RoofEaves, edgeId: string): RoofFascia {
  const fascia = eaves.fascias.find((candidate) => candidate.edgeId === edgeId)
  if (fascia === undefined) throw new Error(`no fascia on edge ${edgeId}`)
  return fascia
}

/** The footprint part inside the plate line of every eave edge, where no soffit hangs. */
function areaInsideEveryPlateLine(roof: Roof): number {
  const inside = roof.outline.reduce(
    (region, edge, index) =>
      edge.kind === 'eave'
        ? clipConvexPolygon(region, halfPlaneLeftOf(edge.start, nextEdge(roof, index, edge).start))
        : region,
    roofFootprint(roof),
  )
  return polygonArea(inside)
}

function expectEavesWellFormed(roof: Roof): void {
  const eaves = eavesOf(roof)
  const soffitArea = eaves.soffits.reduce((sum, soffit) => sum + polygonArea(soffit.corners), 0)
  const footprint = roofFootprint(roof)
  const areaTolerance = polygonPerimeter(footprint) * AREA_SLACK_MM
  expect(
    Math.abs(soffitArea - (polygonArea(footprint) - areaInsideEveryPlateLine(roof))),
  ).toBeLessThanOrEqual(areaTolerance)
  const soffitEdgeIds = new Set(eaves.soffits.map((soffit) => soffit.edgeId))
  const fasciaEdgeIds = eaves.fascias.map((fascia) => fascia.edgeId)
  expect(new Set(fasciaEdgeIds).size).toBe(fasciaEdgeIds.length)
  expect(fasciaEdgeIds.every((edgeId) => soffitEdgeIds.has(edgeId))).toBe(true)
}

describe('roofThickness', () => {
  it('is the 200 millimeter placeholder', () => {
    expect(DEFAULT_ROOF_THICKNESS_MM).toBe(200)
    expect(roofThickness()).toBe(200)
  })
})

describe('roofEaves', () => {
  it('gives a hip roof a soffit and a fascia on each of its four eaves', () => {
    const eaves = eavesOf(sampleRoof(HIP_KINDS))

    expect(eaves.soffits.map((soffit) => soffit.edgeId).sort()).toEqual([
      'east',
      'north',
      'south',
      'west',
    ])
    expect(eaves.fascias.map((fascia) => fascia.edgeId).sort()).toEqual([
      'east',
      'north',
      'south',
      'west',
    ])
    expect(eaves.soffits.every((soffit) => soffit.roofId === 'roof-sample')).toBe(true)
    expect(eaves.fascias.every((fascia) => fascia.roofId === 'roof-sample')).toBe(true)
  })

  it('boxes the south eave of a hip roof under its plane, a roof thickness below the eave line', () => {
    const south = soffitOn(eavesOf(sampleRoof(HIP_KINDS)), 'south')

    expect(south.height).toBeCloseTo(SOFFIT_HEIGHT_MM)
    expect(
      isSamePointSet(south.corners, [
        { x: -400, y: -400 },
        { x: 10400, y: -400 },
        { x: 10000, y: 0 },
        { x: 0, y: 0 },
      ]),
    ).toBe(true)
  })

  it('stands the south fascia of a hip roof on the eave line, one roof thickness tall', () => {
    const south = fasciaOn(eavesOf(sampleRoof(HIP_KINDS)), 'south')

    expect(south.from.x).toBeCloseTo(-400)
    expect(south.from.y).toBeCloseTo(-400)
    expect(south.to.x).toBeCloseTo(10400)
    expect(south.to.y).toBeCloseTo(-400)
    expect(south.bottom).toBeCloseTo(SOFFIT_HEIGHT_MM)
    expect(south.top).toBeCloseTo(FASCIA_TOP_MM)
  })

  it('gives a gable roof a soffit and a fascia on its two eaves only', () => {
    const eaves = eavesOf(sampleRoof(GABLE_KINDS))

    expect(eaves.soffits.map((soffit) => soffit.edgeId).sort()).toEqual(['north', 'south'])
    expect(eaves.fascias.map((fascia) => fascia.edgeId).sort()).toEqual(['north', 'south'])
  })

  it('runs the soffit of a gable roof out to the rake overhang at both ends', () => {
    const south = soffitOn(eavesOf(sampleRoof(GABLE_KINDS)), 'south')

    expect(
      isSamePointSet(south.corners, [
        { x: -300, y: -400 },
        { x: 10300, y: -400 },
        { x: 10300, y: 0 },
        { x: -300, y: 0 },
      ]),
    ).toBe(true)
  })

  it('stands the south fascia of a gable roof out to the rake overhang at both ends', () => {
    const south = fasciaOn(eavesOf(sampleRoof(GABLE_KINDS)), 'south')

    expect(south.from.x).toBeCloseTo(-300)
    expect(south.from.y).toBeCloseTo(-400)
    expect(south.to.x).toBeCloseTo(10300)
    expect(south.to.y).toBeCloseTo(-400)
    expect(south.bottom).toBeCloseTo(SOFFIT_HEIGHT_MM)
    expect(south.top).toBeCloseTo(FASCIA_TOP_MM)
  })

  it('winds every soffit counterclockwise seen from above', () => {
    for (const kinds of [HIP_KINDS, GABLE_KINDS]) {
      for (const soffit of eavesOf(sampleRoof(kinds)).soffits) {
        expect(polygonArea(soffit.corners)).toBeGreaterThan(0)
      }
    }
  })

  it('gives a roof with no overhang no soffit and no fascia', () => {
    const eaves = eavesOf(sampleRoof(HIP_KINDS, { overhang: 0 }))

    expect(eaves.soffits).toEqual([])
    expect(eaves.fascias).toEqual([])
  })
})

describe.each([
  { label: 'convex roofs', arbitrary: roofArbitrary, runs: RUNS, seed: CONVEX_SEED },
  {
    label: 'roofs with several near-straight corners along the eaves',
    arbitrary: multiBentEaveRoofArbitrary,
    runs: MULTI_BEND_RUNS,
    seed: BENT_EAVE_SEED,
  },
])('roofEaves over $label', ({ arbitrary, runs, seed }) => {
  it(
    'hangs soffits over the footprint outside the plate lines, with at most one fascia per eave',
    () => {
      fc.assert(fc.property(arbitrary, expectEavesWellFormed), { numRuns: runs, seed })
    },
    SLOW_PROPERTY_TIMEOUT_MS,
  )
})
