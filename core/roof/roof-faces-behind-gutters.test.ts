import { describe, expect, it } from 'vitest'
import { roofBody, roofFaces } from '../index'
import type { Roof, RoofFace, RoofGeometry, RoofPoint } from '../index'
import {
  geometryOf,
  GUTTER_ROOF_PLATE_MM,
  gutteredGableRoof,
  gutteredHipRoof,
  gutteredShortEaveRoof,
  withoutGutter,
} from './roof-gutter-samples-test-support'
import { expectWellShapedFace, isSamePointSet } from './roof-samples-test-support'

type ExpectedFace = Pick<RoofFace, 'edgeId' | 'tier' | 'deck' | 'corners'>

function at(x: number, y: number, height: number): RoofPoint {
  return { x, y, height }
}

/**
 * The four lower faces of the 10 m by 8 m hip: from the line `out` mm outside the plate at
 * `height`, up to the corners `top`, listed from the south-west one counterclockwise.
 */
function hipFaces(out: number, height: number, top: readonly RoofPoint[]): ExpectedFace[] {
  const sw = at(-out, -out, height)
  const se = at(10000 + out, -out, height)
  const ne = at(10000 + out, 8000 + out, height)
  const nw = at(-out, 8000 + out, height)
  const [topSw, topSe, topNe, topNw] = top as [RoofPoint, RoofPoint, RoofPoint, RoofPoint]
  const distinct = (corners: RoofPoint[]) => [...new Set(corners)]
  return [
    { edgeId: 'south', corners: distinct([sw, se, topSe, topSw]) },
    { edgeId: 'east', corners: distinct([se, ne, topNe, topSe]) },
    { edgeId: 'north', corners: distinct([ne, nw, topNw, topNe]) },
    { edgeId: 'west', corners: distinct([nw, sw, topSw, topNw]) },
  ]
}

const RIDGE_WEST = at(4000, 4000, 5000)
const RIDGE_EAST = at(6000, 4000, 5000)
const HIP_TOP = [RIDGE_WEST, RIDGE_EAST, RIDGE_EAST, RIDGE_WEST]
const BREAK_CORNERS = [
  at(1000, 1000, 5000),
  at(9000, 1000, 5000),
  at(9000, 7000, 5000),
  at(1000, 7000, 5000),
]
const UPPER_RIDGE_WEST = at(4000, 4000, 6500)
const UPPER_RIDGE_EAST = at(6000, 4000, 6500)

const [BREAK_SW, BREAK_SE, BREAK_NE, BREAK_NW] = BREAK_CORNERS as [
  RoofPoint,
  RoofPoint,
  RoofPoint,
  RoofPoint,
]

const UPPER_FACES: ExpectedFace[] = [
  { edgeId: 'south', tier: 1, corners: [BREAK_SW, BREAK_SE, UPPER_RIDGE_EAST, UPPER_RIDGE_WEST] },
  { edgeId: 'east', tier: 1, corners: [BREAK_SE, BREAK_NE, UPPER_RIDGE_EAST] },
  { edgeId: 'north', tier: 1, corners: [BREAK_NE, BREAK_NW, UPPER_RIDGE_WEST, UPPER_RIDGE_EAST] },
  { edgeId: 'west', tier: 1, corners: [BREAK_NW, BREAK_SW, UPPER_RIDGE_WEST] },
]
const DECK_FACE: ExpectedFace = { deck: true, tier: 1, corners: BREAK_CORNERS }

/** The two planes of the gable roof, from a line `out` mm outside the plate up to the ridge. */
function gableFaces(out: number, height: number): ExpectedFace[] {
  const ridge = [at(10300, 4000, 5000), at(-300, 4000, 5000)]
  return [
    { edgeId: 'south', corners: [at(-300, -out, height), at(10300, -out, height), ...ridge] },
    {
      edgeId: 'north',
      corners: [at(10300, 8000 + out, height), at(-300, 8000 + out, height), ...ridge],
    },
  ]
}

function mansard(pitchAbove: number): Roof {
  return gutteredHipRoof({ pitch: 2, profile: { breaks: [{ height: 2000, pitchAbove }] } })
}

interface Case {
  form: string
  roof: Roof
  bare: ExpectedFace[]
  guttered: ExpectedFace[]
}

const CASES: Case[] = [
  {
    form: 'hip',
    roof: gutteredHipRoof(),
    bare: hipFaces(400, 2800, HIP_TOP),
    guttered: hipFaces(200, 2900, HIP_TOP),
  },
  {
    form: 'gable',
    roof: gutteredGableRoof(),
    bare: gableFaces(400, 2800),
    guttered: gableFaces(200, 2900),
  },
  {
    form: 'mansard',
    roof: mansard(0.5),
    bare: [...hipFaces(400, 2200, BREAK_CORNERS), ...UPPER_FACES],
    guttered: [...hipFaces(200, 2600, BREAK_CORNERS), ...UPPER_FACES],
  },
  {
    form: 'decked mansard',
    roof: mansard(0),
    bare: [...hipFaces(400, 2200, BREAK_CORNERS), DECK_FACE],
    guttered: [...hipFaces(200, 2600, BREAK_CORNERS), DECK_FACE],
  },
  {
    form: 'narrow-eaved hip',
    roof: gutteredHipRoof({ overhang: 150 }),
    bare: hipFaces(150, 2925, HIP_TOP),
    guttered: hipFaces(0, 3000, HIP_TOP),
  },
]

function isSameFace(face: RoofFace, expected: ExpectedFace): boolean {
  return (
    face.edgeId === expected.edgeId &&
    face.tier === expected.tier &&
    face.deck === expected.deck &&
    isSamePointSet(face.corners, expected.corners)
  )
}

function expectFaces(faces: readonly RoofFace[], expected: readonly ExpectedFace[]): void {
  expect(faces).toHaveLength(expected.length)
  for (const wanted of expected) {
    const matches = faces.filter((face) => isSameFace(face, wanted))
    expect(matches, `one face like ${JSON.stringify(wanted)}`).toHaveLength(1)
    expectWellShapedFace(matches[0]!.corners)
  }
}

function faceOn({ faces }: RoofGeometry, edgeId: string): RoofFace | undefined {
  return faces.find((face) => face.edgeId === edgeId)
}

/** The lines apart from the ones a gutter adds. */
function roofLinesOf({ lines }: RoofGeometry) {
  return lines.filter((line) => String(line.kind) !== 'gutter')
}

describe('the roof faces behind a box gutter', () => {
  it.each(CASES)(
    'stop at the back lines of a $form roof, and are untouched without the gutter',
    ({ roof, bare, guttered }) => {
      const plain = geometryOf(withoutGutter(roof))
      const cut = geometryOf(roof)

      expectFaces(plain.faces, bare)
      const floor = { defaultCeilingHeight: GUTTER_ROOF_PLATE_MM }
      expect(plain.faces).toEqual(roofFaces(roofBody(withoutGutter(roof), floor)))
      expectFaces(cut.faces, guttered)
      expect(cut.faces.filter((face) => face.tier)).toEqual(plain.faces.filter((face) => face.tier))
      expect(roofLinesOf(cut)).toEqual(plain.lines)
    },
  )

  it('leaves the face of an eave with no fascia whole', () => {
    const roof = gutteredShortEaveRoof()
    const plain = geometryOf(withoutGutter(roof))

    const cut = geometryOf(roof)

    expect(faceOn(cut, 'north')).toEqual(faceOn(plain, 'north'))
    const south = faceOn(cut, 'south')
    expect(
      isSamePointSet(south?.corners ?? [], [
        at(-200, -200, 2900),
        at(6200, -200, 2900),
        at(3100, 2900, 4450),
        at(2900, 2900, 4450),
      ]),
    ).toBe(true)
  })
})
