import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { RoofSoffit } from './roof-eaves'
import { eavesAlone, joinedEavesOf, soffitsOn } from './joined-roof-eaves-test-support'
import {
  crossGableRoof,
  hasVertexNear,
  mainRoof,
  oneStory,
  twoStory,
  wingRoof,
} from './joined-roof-samples-test-support'

const MAIN_ID = mainRoof().id
const GABLE_ID = crossGableRoof().id
const SOFFIT_HEIGHT_MM = 2300
const GABLE_WEST_EAVE_X_MM = 2600
const GABLE_EAST_EAVE_X_MM = 7400
const GABLE_WEST_WALL_X_MM = 3000
const GABLE_EAST_WALL_X_MM = 7000
const MAIN_EAVE_Y_MM = -400
const MAIN_WEST_EAVE_X_MM = -400
const MAIN_EAST_EAVE_X_MM = 10400
const GABLE_SOUTH_EAVE_Y_MM = -1300
const SOFFIT_WIDTH_MM = 400
const MAIN_SOFFIT_PIECE_AREA_MM2 = 1_280_000
const GABLE_SOFFIT_PIECE_AREA_MM2 = SOFFIT_WIDTH_MM * (MAIN_EAVE_Y_MM - GABLE_SOUTH_EAVE_Y_MM)

function expectCornersAndArea(
  soffit: RoofSoffit | undefined,
  area: number,
  expectedCorners: readonly Point[],
): void {
  const corners = soffit?.corners ?? []
  expect(polygonArea(corners)).toBeCloseTo(area)
  for (const corner of expectedCorners) expect(hasVertexNear(corners, corner)).toBe(true)
}

describe('joinedRoofEaves soffits of a cross gable on a hip roof', () => {
  const project = oneStory([mainRoof(), crossGableRoof()])

  it('removes the south soffit of the main roof where the cross gable stands', () => {
    const southSoffits = soffitsOn(joinedEavesOf(project, MAIN_ID), 'south')

    const corners = southSoffits.flatMap((soffit) => soffit.corners)
    expect(
      corners.filter(
        ({ x }) =>
          x > GABLE_WEST_WALL_X_MM + LENGTH_TOLERANCE_MM &&
          x < GABLE_EAST_WALL_X_MM - LENGTH_TOLERANCE_MM,
      ),
    ).toEqual([])
  })

  it('keeps the main south soffit on both sides of the gable, to the wall line of the gable', () => {
    const [west, east] = soffitsOn(joinedEavesOf(project, MAIN_ID), 'south')

    expectCornersAndArea(west, MAIN_SOFFIT_PIECE_AREA_MM2, [
      { x: MAIN_WEST_EAVE_X_MM, y: MAIN_EAVE_Y_MM },
      { x: GABLE_WEST_WALL_X_MM, y: MAIN_EAVE_Y_MM },
      { x: GABLE_WEST_WALL_X_MM, y: 0 },
    ])
    expectCornersAndArea(east, MAIN_SOFFIT_PIECE_AREA_MM2, [
      { x: GABLE_EAST_WALL_X_MM, y: MAIN_EAVE_Y_MM },
      { x: GABLE_EAST_WALL_X_MM, y: 0 },
      { x: MAIN_EAST_EAVE_X_MM, y: MAIN_EAVE_Y_MM },
    ])
  })

  it('gives two soffits with one edge id when a soffit is cut in two', () => {
    const southSoffits = soffitsOn(joinedEavesOf(project, MAIN_ID), 'south')

    expect(southSoffits).toHaveLength(2)
    expect(new Set(southSoffits.map(({ edgeId }) => edgeId))).toEqual(new Set(['south']))
  })

  it('keeps only the part of each gable soffit that lies outside the main roof', () => {
    const eaves = joinedEavesOf(project, GABLE_ID)

    for (const edgeId of ['west', 'east']) {
      const soffits = soffitsOn(eaves, edgeId)
      expect(soffits).toHaveLength(1)
      const corners = soffits[0]?.corners ?? []
      expect(polygonArea(corners)).toBeCloseTo(GABLE_SOFFIT_PIECE_AREA_MM2)
      expect(corners.every(({ y }) => y <= MAIN_EAVE_Y_MM + LENGTH_TOLERANCE_MM)).toBe(true)
    }
    const west = soffitsOn(eaves, 'west')[0]?.corners ?? []
    expect(hasVertexNear(west, { x: GABLE_WEST_EAVE_X_MM, y: MAIN_EAVE_Y_MM })).toBe(true)
    expect(hasVertexNear(west, { x: GABLE_WEST_WALL_X_MM, y: MAIN_EAVE_Y_MM })).toBe(true)
    const east = soffitsOn(eaves, 'east')[0]?.corners ?? []
    expect(hasVertexNear(east, { x: GABLE_EAST_WALL_X_MM, y: MAIN_EAVE_Y_MM })).toBe(true)
    expect(hasVertexNear(east, { x: GABLE_EAST_EAVE_X_MM, y: MAIN_EAVE_Y_MM })).toBe(true)
  })

  it('keeps the height of every soffit it keeps', () => {
    for (const roofId of [MAIN_ID, GABLE_ID]) {
      const { soffits } = joinedEavesOf(project, roofId)

      expect(soffits.length).toBeGreaterThan(0)
      expect(soffits.map(({ height }) => height)).toEqual(soffits.map(() => SOFFIT_HEIGHT_MM))
    }
  })
})

describe('joinedRoofEaves soffits of a wing under the main roof', () => {
  const project = twoStory()

  it('leaves the soffits of the wing and of the main roof as they are alone', () => {
    for (const roofId of [wingRoof().id, MAIN_ID]) {
      expect(joinedEavesOf(project, roofId).soffits).toEqual(eavesAlone(project, roofId).soffits)
    }
  })
})
