import { describe, expect, it } from 'vitest'
import { snapToDerivedGrid } from '../geometry/tolerance'
import type { Point, Project } from '../model/types'
import {
  crossGableRoof,
  joinedSamplePorch,
  legARoof,
  legBRoof,
  mainRoof,
  oneStory,
  placedOf,
  surfaceOf,
  twoStory,
} from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import { eavePlaneHeightAt, eavePlanes } from './roof-body'
import { roofFaces } from './roof-faces'
import { hiddenRegions } from './roof-hidden-regions'
import { LEFTOVER_SHARED_CORNER_ROOFS } from './roof-shared-corner-samples-test-support'
import { expectWellShapedFace, planArea } from './roof-samples-test-support'
import {
  AREA_PRECISION_DIGITS,
  expectUncutFaces,
  HEIGHT_CHECK_TOLERANCE_MM,
  hasCornerAt,
  liesInAPiece,
  liesStrictlyInside,
  liesWithin,
  piecesArea,
  piecesOn,
  roofMovedInX,
  visibleFacesOf,
  wholeFacesOf,
} from './visible-roof-faces-test-support'
import { visibleRoofFaces } from './visible-roof-faces'

const FAR_SHIFT_MM = 20_000
const JOINED_HEIGHT_TOLERANCE_MM = 1e-9
const JOINED_CORNER_ROOF = LEFTOVER_SHARED_CORNER_ROOFS.at(1)?.[1]
const MAIN_SOUTH_VISIBLE_AREA = 19_400_000
const GABLE_WEST_VISIBLE_AREA = 5_040_000

const SOUTH_FACE_HIDDEN_TRIANGLE: Point[] = [
  { x: 2600, y: -400 },
  { x: 7400, y: -400 },
  { x: 5000, y: 2000 },
]
const POINTS_HIDDEN_IN_THE_GABLE: Point[] = [
  { x: 5000, y: 0 },
  { x: 5000, y: 1900 },
  { x: 3500, y: -300 },
  { x: 6500, y: -300 },
]
const POINTS_STILL_VISIBLE_NEXT_TO_THE_GABLE: Point[] = [
  { x: 2500, y: -300 },
  { x: 7500, y: -300 },
  { x: 5000, y: 2100 },
]
const GABLE_WEST_VISIBLE_QUAD: Point[] = [
  { x: 2600, y: -1300 },
  { x: 5000, y: -1300 },
  { x: 5000, y: 2000 },
  { x: 2600, y: -400 },
]
const GABLE_EAST_VISIBLE_QUAD: Point[] = [
  { x: 7400, y: -1300 },
  { x: 5000, y: -1300 },
  { x: 5000, y: 2000 },
  { x: 7400, y: -400 },
]

describe('visibleRoofFaces of a cross gable on a hip roof', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])
  const mainId = mainRoof().id
  const gableId = crossGableRoof().id

  it('removes the part of the main south face that lies inside the gable', () => {
    const south = piecesOn(visibleFacesOf(project, mainId), 'south')

    expect(piecesArea(south)).toBeCloseTo(MAIN_SOUTH_VISIBLE_AREA, AREA_PRECISION_DIGITS)
    for (const { corners } of south) {
      expect(
        corners.filter((corner) => liesStrictlyInside(corner, SOUTH_FACE_HIDDEN_TRIANGLE)),
      ).toEqual([])
    }
    for (const point of POINTS_HIDDEN_IN_THE_GABLE) expect(liesInAPiece(south, point)).toBe(false)
    for (const point of POINTS_STILL_VISIBLE_NEXT_TO_THE_GABLE) {
      expect(liesInAPiece(south, point)).toBe(true)
    }
  })

  it('leaves the west, north, and east faces of the main roof as they are alone', () => {
    const visible = visibleFacesOf(project, mainId)
    const whole = wholeFacesOf(project, mainId)

    expectUncutFaces(
      visible.filter(({ edgeId }) => edgeId !== 'south'),
      whole.filter(({ edgeId }) => edgeId !== 'south'),
    )
  })

  it.each([
    { side: 'west', quad: GABLE_WEST_VISIBLE_QUAD, wallCorner: { x: 2600, y: -400, height: 2500 } },
    { side: 'east', quad: GABLE_EAST_VISIBLE_QUAD, wallCorner: { x: 7400, y: -400, height: 2500 } },
  ])(
    'keeps of the gable $side plane the part in front of the main roof, ending at its eave',
    ({ side, quad, wallCorner }) => {
      const pieces = piecesOn(visibleFacesOf(project, gableId), side)

      expect(piecesArea(pieces)).toBeCloseTo(GABLE_WEST_VISIBLE_AREA, AREA_PRECISION_DIGITS)
      for (const { corners } of pieces) {
        expect(corners.filter((corner) => !liesWithin(corner, quad))).toEqual([])
      }
      expect(hasCornerAt(pieces, wallCorner)).toBe(true)
      expect(hasCornerAt(pieces, { x: 5000, y: 2000, height: 3700 })).toBe(true)
    },
  )
})

describe('visibleRoofFaces of bodies that do not overlap', () => {
  it('removes nothing from a main roof and a cross gable moved 20 meters away', () => {
    const gable = roofMovedInX(crossGableRoof(), FAR_SHIFT_MM)
    const project = oneStory([mainRoof(), gable])

    expectUncutFaces(visibleFacesOf(project, mainRoof().id), wholeFacesOf(project, mainRoof().id))
    expectUncutFaces(visibleFacesOf(project, gable.id), wholeFacesOf(project, gable.id))
  })

  it('removes nothing even though the plane of the far gable hides the whole plane of the main roof', () => {
    const gable = roofMovedInX(crossGableRoof(), FAR_SHIFT_MM)
    const project = oneStory([mainRoof(), gable])
    const southPlane = surfaceOf(placedOf(project, mainRoof().id), 'south')

    expect(hiddenRegions(southPlane, placedOf(project, gable.id))).not.toHaveLength(0)
    expectUncutFaces(visibleFacesOf(project, mainRoof().id), wholeFacesOf(project, mainRoof().id))
  })
})

describe('visibleRoofFaces of a roof that no other body touches', () => {
  it('gives each corner of a face the one height that roofFaces gives it', () => {
    if (JOINED_CORNER_ROOF === undefined) throw new Error('no roof with joined corners')
    const placed = placedOf(oneStory([JOINED_CORNER_ROOF]), JOINED_CORNER_ROOF.id)

    const visible = visibleRoofFaces(placed, [])

    expect(visible.map(({ edgeId }) => edgeId)).toEqual(
      roofFaces(placed.body).map(({ edgeId }) => edgeId),
    )
    for (const [index, face] of roofFaces(placed.body).entries()) {
      const heights = (visible[index]?.corners ?? []).map((corner) => corner.height)
      expect(heights).toHaveLength(face.corners.length)
      for (const [cornerIndex, corner] of face.corners.entries()) {
        expect(
          Math.abs((heights[cornerIndex] ?? NaN) - corner.height),
          `corner ${cornerIndex} of ${face.edgeId}`,
        ).toBeLessThanOrEqual(JOINED_HEIGHT_TOLERANCE_MM)
      }
    }
  })
})

const SAMPLE_PROJECTS: { label: string; project: Pick<Project, 'floors'> }[] = [
  { label: 'a cross gable on a hip roof', project: oneStory([mainRoof(), crossGableRoof()]) },
  { label: 'a wing and a bay under a main roof', project: twoStory() },
  { label: 'a porch against a house roof', project: oneStory([mainRoof()], [joinedSamplePorch()]) },
  { label: 'the two legs of an L-shaped story', project: oneStory([legARoof(), legBRoof()]) },
]

describe.each(SAMPLE_PROJECTS)('every visible piece of $label', ({ project }) => {
  const placed = placedRoofBodies(project)

  it('is a convex counterclockwise polygon with no degenerate corner, on the derived grid', () => {
    for (const { body } of placed) {
      for (const { corners } of visibleFacesOf(project, body.roof.id)) {
        expectWellShapedFace(corners)
        expect(planArea(corners)).toBeGreaterThan(0)
        for (const corner of corners) {
          expect(snapToDerivedGrid(corner.x)).toBe(corner.x)
          expect(snapToDerivedGrid(corner.y)).toBe(corner.y)
        }
      }
    }
  })

  it('takes its heights from the plane of its own face, above the host floor', () => {
    for (const { body } of placed) {
      for (const face of visibleFacesOf(project, body.roof.id)) {
        const plane = eavePlanes(body.roof).find(({ edgeId }) => edgeId === face.edgeId)
        expect(plane, `an eave plane for ${face.edgeId}`).toBeDefined()
        for (const corner of face.corners) {
          const planeHeight = plane ? eavePlaneHeightAt(body, plane, corner) : NaN
          expect(Math.abs(corner.height - planeHeight)).toBeLessThanOrEqual(
            HEIGHT_CHECK_TOLERANCE_MM,
          )
        }
      }
    }
  })
})
