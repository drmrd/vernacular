import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import {
  bayRoof,
  hasVertexNear,
  joinedSamplePorch,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  placedOf,
  surfaceOf,
  twoStory,
  VERTEX_TOLERANCE_MM,
  wingRoof,
} from './joined-roof-samples-test-support'
import { hiddenRegions } from './roof-hidden-regions'
import { planArea } from './roof-samples-test-support'
import {
  AREA_PRECISION_DIGITS,
  expectUncutFaces,
  hasCornerAt,
  liesInAPiece,
  piecesArea,
  piecesOn,
  visibleFacesOf,
  wholeFacesOf,
} from './visible-roof-faces-test-support'

const WING_FACE_AREA = 10_320_000
const WING_ABUTTING_Y_MM = 6000
const WING_REGION_BOUNDS = { westMax: 1800, eastMin: 8200 }
const WALL_CORNER_HEIGHT_MM = 3150
const EAVE_HEIGHT_MM = 2700
const PORCH_TRAPEZOID_AREA = 560_000
const PORCH_MEETS_HOUSE_ROOF_Y_MM = -200
const PORCH_MEETS_HOUSE_ROOF_HEIGHT_MM = 2600
const PORCH_SOUTH_CREASE_XS = [3800, 6200]
const PORCH_ID = joinedSamplePorch().id
const LEG_A_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 10000, y: 6000 },
  { x: 0, y: 6000 },
]

describe('visibleRoofFaces of a wing roof under a main roof', () => {
  const project = twoStory()
  const wingId = wingRoof().id

  it('keeps both wing faces whole, each 2400 by 4300 and reaching the main wall at y = 6000', () => {
    const faces = visibleFacesOf(project, wingId)

    expect(faces.map(({ edgeId }) => edgeId).sort()).toEqual(['east', 'west'])
    for (const face of faces) {
      expect(planArea(face.corners)).toBeCloseTo(WING_FACE_AREA, AREA_PRECISION_DIGITS)
      const lowestY = Math.min(...face.corners.map(({ y }) => y))
      expect(Math.abs(lowestY - WING_ABUTTING_Y_MM)).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
    }
  })

  it('keeps every face of the main roof as it is alone', () => {
    const mainId = mainRoof().id

    expectUncutFaces(visibleFacesOf(project, mainId), wholeFacesOf(project, mainId))
  })

  it.each(['east', 'west'])(
    'hides regions of the wing %s plane that reach no wing face',
    (edgeId) => {
      const regions = hiddenRegions(
        surfaceOf(placedOf(project, wingId), edgeId),
        placedOf(project, mainRoof().id),
      )

      expect(regions).not.toHaveLength(0)
      for (const region of regions) {
        const beyondWestEave = region.every(({ x }) => x <= WING_REGION_BOUNDS.westMax)
        const beyondEastEave = region.every(({ x }) => x >= WING_REGION_BOUNDS.eastMin)
        const beforeWingStarts = region.every(
          ({ y }) => y <= WING_ABUTTING_Y_MM + VERTEX_TOLERANCE_MM,
        )
        expect(beyondWestEave || beyondEastEave || beforeWingStarts).toBe(true)
      }
    },
  )
})

describe('visibleRoofFaces of a bay roof under a main roof', () => {
  const faces = visibleFacesOf(twoStory(), bayRoof().id)
  const frontTrapezoid = [
    { x: 900, y: -900, height: EAVE_HEIGHT_MM },
    { x: 2100, y: -900, height: EAVE_HEIGHT_MM },
    { x: 1727.208, y: 0, height: WALL_CORNER_HEIGHT_MM },
    { x: 1272.792, y: 0, height: WALL_CORNER_HEIGHT_MM },
  ]
  const westTriangle = [
    { x: 0, y: 0, height: EAVE_HEIGHT_MM },
    { x: 900, y: -900, height: EAVE_HEIGHT_MM },
    { x: 1272.792, y: 0, height: WALL_CORNER_HEIGHT_MM },
  ]

  it('has three faces: a front trapezoid and a triangle on each side', () => {
    expect(faces).toHaveLength(3)
    const trapezoids = faces.filter(({ corners }) => corners.length === frontTrapezoid.length)
    expect(trapezoids).toHaveLength(1)
    expect(faces.filter(({ corners }) => corners.length === westTriangle.length)).toHaveLength(2)
  })

  it('creases the front and the west face along x = (sqrt(2) - 1) * y + 900 * sqrt(2)', () => {
    for (const corner of [...frontTrapezoid, ...westTriangle]) {
      expect(hasCornerAt(faces, corner), `a corner at ${corner.x}, ${corner.y}`).toBe(true)
    }
    const front = faces.find(({ corners }) => corners.length === frontTrapezoid.length)
    for (const corner of frontTrapezoid)
      expect(hasVertexNear(front?.corners ?? [], corner)).toBe(true)
  })
})

describe('visibleRoofFaces of a porch roof against a house roof', () => {
  const project = oneStory([mainRoof()], [joinedSamplePorch()])
  const mainSouth = (): ReturnType<typeof piecesOn> =>
    piecesOn(visibleFacesOf(project, mainRoof().id), 'south')
  const cutTrapezoid: Point[] = [
    { x: 3400, y: -400 },
    { x: 6600, y: -400 },
    { x: 6200, y: -200 },
    { x: 3800, y: -200 },
  ]

  it('takes the trapezoid under the porch roof out of the main south face', () => {
    const whole = piecesOn(wholeFacesOf(project, mainRoof().id), 'south')

    expect(piecesArea(whole) - piecesArea(mainSouth())).toBeCloseTo(
      PORCH_TRAPEZOID_AREA,
      AREA_PRECISION_DIGITS,
    )
    for (const corner of cutTrapezoid) {
      expect(mainSouth().some(({ corners }) => hasVertexNear(corners, corner))).toBe(true)
    }
    expect(liesInAPiece(mainSouth(), { x: 5000, y: -300 })).toBe(false)
    expect(liesInAPiece(mainSouth(), { x: 3500, y: -300 })).toBe(true)
    expect(liesInAPiece(mainSouth(), { x: 5000, y: -100 })).toBe(true)
  })

  it('cuts the porch south face where it meets the house roof, at y = -200 and height 2600', () => {
    const porchSouth = piecesOn(visibleFacesOf(project, PORCH_ID), 'south')
    const highestY = Math.max(...porchSouth.flatMap(({ corners }) => corners.map(({ y }) => y)))

    expect(porchSouth).not.toHaveLength(0)
    expect(highestY).toBeLessThanOrEqual(PORCH_MEETS_HOUSE_ROOF_Y_MM + LENGTH_TOLERANCE_MM)
    for (const x of PORCH_SOUTH_CREASE_XS) {
      expect(
        hasCornerAt(porchSouth, {
          x,
          y: PORCH_MEETS_HOUSE_ROOF_Y_MM,
          height: PORCH_MEETS_HOUSE_ROOF_HEIGHT_MM,
        }),
      ).toBe(true)
    }
  })
})

describe('visibleRoofFaces of the two legs of an L-shaped story', () => {
  const project = oneStory([legARoof(), legBRoof()])

  it('gives the shared west plane to the first leg and keeps its west face whole', () => {
    const legAId = legARoof().id

    expectUncutFaces(
      piecesOn(visibleFacesOf(project, legAId), 'west'),
      piecesOn(wholeFacesOf(project, legAId), 'west'),
    )
  })

  it('leaves the second leg no west piece inside the outline of the first leg', () => {
    const pieces = piecesOn(visibleFacesOf(project, legBRoof().id), 'west')
    const insideLegA = pieces.filter(({ corners }) =>
      corners.every((corner) => pointInPolygon(corner, LEG_A_OUTLINE)),
    )

    expect(insideLegA).toEqual([])
    expect(liesInAPiece(pieces, { x: 500, y: 3000 })).toBe(false)
    expect(liesInAPiece(pieces, { x: 1000, y: 2000 })).toBe(false)
    expect(liesInAPiece(pieces, { x: 1000, y: 8000 })).toBe(true)
  })
})
