import { describe, expect, it } from 'vitest'
import type { Project } from '../model/types'
import { deriveJoinedRoofGeometry } from './joined-roof-geometry'
import { between, expectLinesOfAlone, ofKind } from './joined-roof-lines-test-support'
import { oneStory, placedOf } from './joined-roof-samples-test-support'
import { placedRoofBodies } from './placed-roof-bodies'
import type { RoofFace } from './roof-faces'
import type { RoofGeometry } from './roof-geometry'
import { isSameLineSet } from './roof-samples-test-support'
import { crossWingRoof, gambrelRoof, mansardRoof } from './two-plane-roof-samples-test-support'
import {
  AREA_PRECISION_DIGITS,
  hasCornerAt,
  liesInAPiece,
  othersOf,
  piecesArea,
  piecesOn,
} from './visible-roof-faces-test-support'

const UPPER_TIER = 1

/*
 * Where the planes of the two roofs meet, worked out by hand. With t the distance in from a wing
 * eave and y the distance in from the south wall, the wing stands at 3000 + t, the lower south
 * plane at 3000 + 2y, and the upper south plane at 5000 + (y - 1000) / 2. So a valley runs along
 * y = t / 2 up to the break (t = 2000, y = 1000), then along y = 2t - 3000 up to the wing ridge.
 * The wide wing has its ridge at t = 3000, so its valleys end at y = 3000 on the upper plane. The
 * low wing has its ridge at t = 1500, so its valleys end at y = 750 on the lower plane.
 */
const VALLEYS_ACROSS_THE_BREAK = [
  between([2000, 0, 3000], [4000, 1000, 5000]),
  between([4000, 1000, 5000], [5000, 3000, 6000]),
  between([8000, 0, 3000], [6000, 1000, 5000]),
  between([6000, 1000, 5000], [5000, 3000, 6000]),
]
const LOW_WING_HALF_WIDTH_MM = 1500
const VALLEYS_BELOW_THE_BREAK = [
  between([3500, 0, 3000], [5000, 750, 4500]),
  between([6500, 0, 3000], [5000, 750, 4500]),
]

/** The joined geometry of the roof with the given id among the other roofs of the project. */
function joinedGeometryOf(project: Pick<Project, 'floors'>, roofId: string): RoofGeometry {
  const placed = placedOf(project, roofId)
  return deriveJoinedRoofGeometry(placed, othersOf(placedRoofBodies(project), placed))
}

function lowerPieces(faces: readonly RoofFace[], edgeId: string): RoofFace[] {
  return piecesOn(faces, edgeId).filter(({ tier }) => tier === undefined)
}

function upperPieces(faces: readonly RoofFace[], edgeId: string): RoofFace[] {
  return piecesOn(faces, edgeId).filter(({ tier }) => tier === UPPER_TIER)
}

describe('a gambrel crossed by a gable wing whose ridge meets the upper plane', () => {
  const project = oneStory([gambrelRoof(), crossWingRoof()])
  const gambrel = joinedGeometryOf(project, gambrelRoof().id)
  const wing = joinedGeometryOf(project, crossWingRoof().id)

  it('meets the wing along valleys that bend at the break and end at the wing ridge', () => {
    const valleys = ofKind([...gambrel.lines, ...wing.lines], 'valley')

    expect(isSameLineSet(valleys, VALLEYS_ACROSS_THE_BREAK)).toBe(true)
  })

  it('stops the south break line at the valleys and keeps the north one whole', () => {
    expect(
      isSameLineSet(ofKind(gambrel.lines, 'break'), [
        between([0, 1000, 5000], [4000, 1000, 5000]),
        between([6000, 1000, 5000], [10000, 1000, 5000]),
        between([0, 7000, 5000], [10000, 7000, 5000]),
      ]),
    ).toBe(true)
  })

  it('keeps the gambrel ridge a ridge and splits its south eave around the wing', () => {
    expect(
      isSameLineSet(ofKind(gambrel.lines, 'ridge'), [
        between([0, 4000, 6500], [10000, 4000, 6500]),
      ]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(gambrel.lines, 'eave'), [
        between([0, 0, 3000], [2000, 0, 3000]),
        between([8000, 0, 3000], [10000, 0, 3000]),
        between([10000, 8000, 3000], [0, 8000, 3000]),
      ]),
    ).toBe(true)
  })

  it('adds no line to the gambrel but its own rakes and the valleys', () => {
    expect(ofKind(gambrel.lines, 'hip')).toEqual([])
    expect(ofKind(gambrel.lines, 'abutment')).toEqual([])
    expect(ofKind(gambrel.lines, 'rake')).toHaveLength(8)
  })

  it('hides the part of the lower south plane under the wing', () => {
    const pieces = lowerPieces(gambrel.faces, 'south')

    expect(piecesArea(pieces)).toBeCloseTo(6_000_000, AREA_PRECISION_DIGITS)
    expect(liesInAPiece(pieces, { x: 5000, y: 500 })).toBe(false)
    expect(hasCornerAt(pieces, { x: 2000, y: 0, height: 3000 })).toBe(true)
    expect(hasCornerAt(pieces, { x: 4000, y: 1000, height: 5000 })).toBe(true)
  })

  it('hides the part of the upper south plane under the wing, and no more', () => {
    const pieces = upperPieces(gambrel.faces, 'south')

    expect(piecesArea(pieces)).toBeCloseTo(28_000_000, AREA_PRECISION_DIGITS)
    expect(liesInAPiece(pieces, { x: 5000, y: 2900 })).toBe(false)
    expect(liesInAPiece(pieces, { x: 5000, y: 3100 })).toBe(true)
    expect(hasCornerAt(pieces, { x: 5000, y: 3000, height: 6000 })).toBe(true)
  })

  it('leaves the north planes of the gambrel whole', () => {
    expect(piecesArea(lowerPieces(gambrel.faces, 'north'))).toBeCloseTo(
      10_000_000,
      AREA_PRECISION_DIGITS,
    )
    expect(piecesArea(upperPieces(gambrel.faces, 'north'))).toBeCloseTo(
      30_000_000,
      AREA_PRECISION_DIGITS,
    )
  })

  it.each(['west', 'east'])('runs the %s plane of the wing on up to the valley', (edgeId) => {
    const pieces = piecesOn(wing.faces, edgeId)

    expect(piecesArea(pieces)).toBeCloseTo(9_000_000, AREA_PRECISION_DIGITS)
    expect(hasCornerAt(pieces, { x: 5000, y: 3000, height: 6000 })).toBe(true)
  })

  it('ends the wing ridge where it meets the upper plane', () => {
    expect(
      isSameLineSet(ofKind(wing.lines, 'ridge'), [
        between([5000, -2000, 6000], [5000, 3000, 6000]),
      ]),
    ).toBe(true)
  })
})

describe('a gambrel crossed by a gable wing whose ridge stays below the break', () => {
  const lowWing = crossWingRoof({ halfWidth: LOW_WING_HALF_WIDTH_MM })
  const project = oneStory([gambrelRoof(), lowWing])
  const gambrel = joinedGeometryOf(project, gambrelRoof().id)
  const wing = joinedGeometryOf(project, lowWing.id)

  it('meets the wing along two straight valleys on the lower plane', () => {
    const valleys = ofKind([...gambrel.lines, ...wing.lines], 'valley')

    expect(isSameLineSet(valleys, VALLEYS_BELOW_THE_BREAK)).toBe(true)
  })

  it('keeps both break lines whole', () => {
    expect(
      isSameLineSet(ofKind(gambrel.lines, 'break'), [
        between([0, 1000, 5000], [10000, 1000, 5000]),
        between([0, 7000, 5000], [10000, 7000, 5000]),
      ]),
    ).toBe(true)
  })
})

describe('a mansard crossed by a gable wing', () => {
  const project = oneStory([mansardRoof(), crossWingRoof()])
  const { lines } = joinedGeometryOf(project, mansardRoof().id)

  it('keeps its lower and upper hips as hips and its ridge as a ridge', () => {
    expect(
      isSameLineSet(ofKind(lines, 'hip'), [
        between([0, 0, 3000], [1000, 1000, 5000]),
        between([10000, 0, 3000], [9000, 1000, 5000]),
        between([10000, 8000, 3000], [9000, 7000, 5000]),
        between([0, 8000, 3000], [1000, 7000, 5000]),
        between([1000, 1000, 5000], [4000, 4000, 6500]),
        between([9000, 1000, 5000], [6000, 4000, 6500]),
        between([9000, 7000, 5000], [6000, 4000, 6500]),
        between([1000, 7000, 5000], [4000, 4000, 6500]),
      ]),
    ).toBe(true)
    expect(
      isSameLineSet(ofKind(lines, 'ridge'), [between([4000, 4000, 6500], [6000, 4000, 6500])]),
    ).toBe(true)
    expect(ofKind(lines, 'abutment')).toEqual([])
  })
})

describe('a two-plane roof joined with no other roof', () => {
  it.each([mansardRoof(), gambrelRoof()])('gives the $id the lines it has on its own', (roof) => {
    expectLinesOfAlone(oneStory([roof]), roof.id)
  })
})
