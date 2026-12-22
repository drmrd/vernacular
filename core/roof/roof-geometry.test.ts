import { describe, expect, it } from 'vitest'
import type { Roof, RoofEdge } from '../model/roof'
import type { Point } from '../model/types'
import { NO_GUTTER_PARTS } from '../index'
import { gableEndWalls } from './gable-end-walls'
import { roofBody, roofFootprint } from './roof-body'
import { roofEaves } from './roof-eaves'
import { roofFaces } from './roof-faces'
import { deriveRoofGeometry } from './roof-geometry'
import { roofLines } from './roof-lines'
import { checkedRoof, MAXIMUM_ROOF_OVERHANG_MM, MAXIMUM_ROOF_PITCH } from './roof-rules'
import {
  GABLE_KINDS,
  SAMPLE_PLATE_HEIGHT_MM,
  sampleRoof,
  sampleRoofWithoutPlateHeight,
} from './roof-samples-test-support'

const FLOOR = { defaultCeilingHeight: 2438 }

describe('deriveRoofGeometry', () => {
  const roof = sampleRoof(GABLE_KINDS)
  const body = roofBody(roof, FLOOR)
  const geometry = deriveRoofGeometry(roof, FLOOR)

  it('names the roof and takes its plate height from the roof', () => {
    expect(geometry.roofId).toBe(roof.id)
    expect(geometry.plateHeight).toBe(SAMPLE_PLATE_HEIGHT_MM)
  })

  it('takes the plate height from the floor when the roof stores none', () => {
    const unstored = deriveRoofGeometry(sampleRoofWithoutPlateHeight(GABLE_KINDS), FLOOR)

    expect(unstored.plateHeight).toBe(FLOOR.defaultCeilingHeight)
  })

  it('holds the footprint of the roof', () => {
    expect(geometry.footprint).toEqual(roofFootprint(roof))
  })

  it('holds the faces, the lines, and the gable end walls of the roof body', () => {
    expect(geometry.faces).toEqual(roofFaces(body))
    expect(geometry.lines).toEqual(roofLines(body))
    expect(geometry.gableEndWalls).toEqual(gableEndWalls(body))
  })

  it('holds the soffits and the fascias of the roof body', () => {
    const eaves = roofEaves(body)

    expect(geometry.soffits).toEqual(eaves.soffits)
    expect(geometry.fascias).toEqual(eaves.fascias)
  })

  it('holds the eave ends of the roof body', () => {
    const { eaveEnds } = roofEaves(body)

    expect(eaveEnds.length).toBeGreaterThan(0)
    expect(geometry.eaveEnds).toEqual(eaveEnds)
  })
})

function eaveOutline(corners: readonly Point[]): RoofEdge[] {
  return corners.map((start, index) => ({ id: `edge-${index}`, start, kind: 'eave' }))
}

const NOT_CONVEX_CORNERS: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 5000, y: 2000 },
  { x: 0, y: 6000 },
]

/** The sample roof with every edge id replaced, in outline order. */
function withEdgeIds(roof: Roof, ids: readonly string[]): Roof {
  return {
    ...roof,
    outline: roof.outline.map((edge, index) => ({ ...edge, id: ids[index] ?? '' })),
  }
}

/** Each roof is schema-valid and breaks one rule that `checkedRoof` enforces. */
const REJECTED_ROOFS: [string, () => Roof][] = [
  [
    'has no eave edge',
    () => sampleRoof({ south: 'gable', north: 'gable', east: 'gable', west: 'gable' }),
  ],
  ['has a pitch above the maximum', () => sampleRoof({}, { pitch: MAXIMUM_ROOF_PITCH + 1 })],
  ['has a pitch of zero', () => sampleRoof({}, { pitch: 0 })],
  ['has a negative pitch', () => sampleRoof({}, { pitch: -0.5 })],
  [
    'has an overhang above the maximum',
    () => sampleRoof({}, { overhang: MAXIMUM_ROOF_OVERHANG_MM + 1 }),
  ],
  ['has two edges with the same id', () => withEdgeIds(sampleRoof(), ['a', 'a', 'b', 'c'])],
  ['has a colon in an edge id', () => withEdgeIds(sampleRoof(), ['a:b', 'c', 'd', 'e'])],
  [
    'has only two edges',
    () => sampleRoof({}, { outline: eaveOutline(NOT_CONVEX_CORNERS.slice(0, 2)) }),
  ],
  [
    'has an outline that is not convex',
    () => sampleRoof({}, { outline: eaveOutline(NOT_CONVEX_CORNERS) }),
  ],
]

describe('deriveRoofGeometry given a roof that the roof rules reject', () => {
  it.each(REJECTED_ROOFS)('gives an empty geometry for a roof that %s', (_name, build) => {
    const roof = build()

    expect(deriveRoofGeometry(roof, FLOOR)).toEqual({
      roofId: roof.id,
      plateHeight: SAMPLE_PLATE_HEIGHT_MM,
      footprint: [],
      faces: [],
      lines: [],
      gableEndWalls: [],
      soffits: [],
      fascias: [],
      eaveEnds: [],
      gutters: NO_GUTTER_PARTS,
    })
  })

  it('gives a clockwise roof the geometry of its counterclockwise form', () => {
    const counterclockwise = sampleRoof(GABLE_KINDS)
    const [south, east, north, west] = counterclockwise.outline
    const clockwise = { ...counterclockwise, outline: [south, west, north, east] as RoofEdge[] }

    const geometry = deriveRoofGeometry(clockwise, FLOOR)

    expect(geometry.faces.length).toBeGreaterThan(0)
    expect(geometry).toEqual(deriveRoofGeometry(checkedRoof(clockwise), FLOOR))
  })
})
