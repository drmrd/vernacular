import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { RoofSoffit } from './roof-eaves'
import { liesWithin } from './visible-roof-faces-test-support'
import { eavesAlone, joinedEavesOf, soffitsOn } from './joined-roof-eaves-test-support'
import {
  crossGableRoof,
  hasVertexNear,
  joinedSamplePorch,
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
const MAIN_SOFFIT_PIECE_AREA_MM2 =
  (SOFFIT_WIDTH_MM * (GABLE_WEST_WALL_X_MM - MAIN_WEST_EAVE_X_MM + GABLE_WEST_WALL_X_MM)) / 2
const SOFFIT_MIDDLE_POINT: Point = { x: 5000, y: -200 }
const LOWER_GABLE_PLATE_HEIGHT_MM = 1500
const LOWER_GABLE_SOFFIT_HEIGHT_MM = 1100
const MAIN_WALL_Y_MM = 0
const PORCH_WEST_CROSSING_X_MM = 2600
const PORCH_EAST_CROSSING_X_MM = 7400
const PORCH_CUT_SOFFIT_AREA_MM2 =
  (SOFFIT_WIDTH_MM * (PORCH_WEST_CROSSING_X_MM - MAIN_WEST_EAVE_X_MM + PORCH_WEST_CROSSING_X_MM)) /
  2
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
    const uncut = soffitsOn(eavesAlone(project, MAIN_ID), 'south')
    const cut = soffitsOn(joinedEavesOf(project, MAIN_ID), 'south')

    expect(uncut.some(({ corners }) => liesWithin(SOFFIT_MIDDLE_POINT, corners))).toBe(true)
    expect(cut.some(({ corners }) => liesWithin(SOFFIT_MIDDLE_POINT, corners))).toBe(false)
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

  it('splits only the south soffit of the main roof, and keeps its other soffits whole', () => {
    const { soffits } = joinedEavesOf(project, MAIN_ID)

    expect(soffits.map(({ edgeId }) => edgeId).sort()).toEqual([
      'east',
      'north',
      'south',
      'south',
      'west',
    ])
    expect(soffits.every(({ roofId }) => roofId === MAIN_ID)).toBe(true)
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

describe('joinedRoofEaves soffits under a sloped roof of another body', () => {
  const project = oneStory([mainRoof()], [joinedSamplePorch()])

  it('cuts the south soffit of the main roof where the porch roof rises past it', () => {
    const [west, east] = soffitsOn(joinedEavesOf(project, MAIN_ID), 'south')

    expectCornersAndArea(west, PORCH_CUT_SOFFIT_AREA_MM2, [
      { x: PORCH_WEST_CROSSING_X_MM, y: MAIN_EAVE_Y_MM },
      { x: PORCH_WEST_CROSSING_X_MM, y: MAIN_WALL_Y_MM },
    ])
    expectCornersAndArea(east, PORCH_CUT_SOFFIT_AREA_MM2, [
      { x: PORCH_EAST_CROSSING_X_MM, y: MAIN_EAVE_Y_MM },
      { x: PORCH_EAST_CROSSING_X_MM, y: MAIN_WALL_Y_MM },
    ])
  })
})

describe('joinedRoofEaves soffits of a gable with a lower plate than the main roof', () => {
  const lowerGable = { ...crossGableRoof(), plateHeight: LOWER_GABLE_PLATE_HEIGHT_MM }
  const project = oneStory([mainRoof(), lowerGable])

  it('keeps the gable soffit under the eave of the main roof, up to the wall', () => {
    const eaves = joinedEavesOf(project, GABLE_ID)

    expect(eaves.soffits.map(({ height }) => height)).toEqual([
      LOWER_GABLE_SOFFIT_HEIGHT_MM,
      LOWER_GABLE_SOFFIT_HEIGHT_MM,
    ])
    const west = soffitsOn(eaves, 'west')
    expect(west).toHaveLength(1)
    expectCornersAndArea(west[0], SOFFIT_WIDTH_MM * (MAIN_WALL_Y_MM - GABLE_SOUTH_EAVE_Y_MM), [
      { x: GABLE_WEST_EAVE_X_MM, y: MAIN_WALL_Y_MM },
      { x: GABLE_WEST_WALL_X_MM, y: MAIN_WALL_Y_MM },
      { x: GABLE_WEST_EAVE_X_MM, y: GABLE_SOUTH_EAVE_Y_MM },
    ])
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
