import { describe, expect, it } from 'vitest'
import { hasLine, joinedLinesOf, between, ofKind } from './joined-roof-lines-test-support'
import {
  mainRoof,
  oneStory,
  placedOf,
  totalArea,
  VERTEX_TOLERANCE_MM,
  wallHeightPorch,
} from './joined-roof-samples-test-support'
import { visibleAmongOthers, visibleFacesOf, piecesOn } from './visible-roof-faces-test-support'
import { visibleRoofFaces } from './visible-roof-faces'
import type { RoofLine } from './roof-lines'
import type { Point } from '../model/types'

const MAIN_ID = mainRoof().id
const PORCH_ID = wallHeightPorch().id
const RUN_ON_Y_MM = 1500
const AREA_TAKEN_MM2 = 7_095_000
const AREA_TOLERANCE_MM2 = 1
const STEEP_PORCH = { roof: { pitch: 0.5, overhang: 300 } }
const HOUSE_RIDGE_END = { x: 5000, y: 3000 }

const runOn = oneStory([mainRoof()], [wallHeightPorch()])

function linesOfBoth(project: typeof runOn): RoofLine[] {
  return [...joinedLinesOf(project, MAIN_ID), ...joinedLinesOf(project, PORCH_ID)]
}

function isNear(point: Point, expected: Point): boolean {
  return (
    Math.abs(point.x - expected.x) <= VERTEX_TOLERANCE_MM &&
    Math.abs(point.y - expected.y) <= VERTEX_TOLERANCE_MM
  )
}

describe('a wall-height porch roof run on into the main roof', () => {
  it('meets the main roof along two valleys', () => {
    const lines = linesOfBoth(runOn)

    expect(hasLine(lines, between([8300, -150, 2625], [5000, 1500, 3450]))).toBe(true)
    expect(hasLine(lines, between([1700, -150, 2625], [5000, 1500, 3450]))).toBe(true)
  })

  it('gives the porch roof a short ridge and no abutment', () => {
    const lines = joinedLinesOf(runOn, PORCH_ID)

    expect(hasLine(ofKind(lines, 'ridge'), between([5000, 1000, 3450], [5000, 1500, 3450]))).toBe(
      true,
    )
    expect(ofKind(lines, 'abutment')).toEqual([])
    const alongTheWall = linesOfBoth(runOn).filter(
      ({ from, to }) =>
        Math.abs(from.y) <= VERTEX_TOLERANCE_MM &&
        Math.abs(to.y) <= VERTEX_TOLERANCE_MM &&
        Math.min(from.x, to.x) >= 2000 - VERTEX_TOLERANCE_MM &&
        Math.max(from.x, to.x) <= 8000 + VERTEX_TOLERANCE_MM,
    )
    expect(alongTheWall).toEqual([])
  })

  it('takes 7,095,000 square millimeters from the main south plane and shows no porch beyond the valleys', () => {
    const main = placedOf(runOn, MAIN_ID)
    const southAlone = piecesOn(visibleRoofFaces(main, []), 'south')
    const southJoined = piecesOn(visibleFacesOf(runOn, MAIN_ID), 'south')
    const area = (pieces: typeof southAlone) => totalArea(pieces.map(({ corners }) => corners))

    expect(Math.abs(area(southAlone) - area(southJoined) - AREA_TAKEN_MM2)).toBeLessThanOrEqual(
      AREA_TOLERANCE_MM2,
    )
    const porchCorners = visibleAmongOthers(runOn, placedOf(runOn, PORCH_ID)).flatMap(
      ({ corners }) => corners,
    )
    expect(porchCorners.length).toBeGreaterThan(0)
    expect(Math.max(...porchCorners.map(({ y }) => y))).toBeLessThanOrEqual(
      RUN_ON_Y_MM + VERTEX_TOLERANCE_MM,
    )
  })

  it('meets the main roof along two valleys that end at the house ridge when the porch is as steep as the house', () => {
    const project = oneStory([mainRoof()], [wallHeightPorch(STEEP_PORCH)])

    const valleys = ofKind(linesOfBoth(project), 'valley')

    expect(valleys).toHaveLength(2)
    for (const { from, to } of valleys) {
      expect(isNear(from, HOUSE_RIDGE_END) || isNear(to, HOUSE_RIDGE_END)).toBe(true)
    }
    expect(ofKind(joinedLinesOf(project, PORCH_ID), 'abutment')).toEqual([])
  })
})
