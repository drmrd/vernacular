// A ceiling panel in an invented room whose south wall has a bay that stands outside it. The panel
// has one corner on each facet, and the changes below take facets away or give them (ADR-0306).

import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWalls,
  HOUSE_FLOOR_ID,
} from '../../bay/bay-house-test-support'
import { sampleBoxBay, sampleBowBay } from '../../bay/bay-test-support'
import { polygonArea } from '../../geometry/polygon'
import { finishRegionCeiling, finishRegionProblems } from '../../index'
import type { Bay } from '../../model/bay'
import type { CeilingPoint, FinishRegion, WallFaceId } from '../../model/finish-regions'
import type { Project } from '../../model/types'
import { recordOf, ROOM } from '../../scene/finish-region-ceiling-covers-test-support'
import { inputOf } from '../../scene/finish-region-covers-test-support'
import { facetSide } from '../testing/bay-area-fixture'
import { setBay, setBayType } from './bay-commands'
import { bayDispatcher } from './bay-commands-test-support'

const IN_MM = 600
const SQUARE_MM_PER_SQUARE_M = 1_000_000

function corner(face: WallFaceId, mm: number): CeilingPoint {
  return { ...face, along: { from: 'start', mm }, inMm: IN_MM }
}

const inside = (wallId: string): WallFaceId => ({ wallId, side: 'left' })

const onFacet = (facet: number, mm = 87): CeilingPoint => corner(facetSide(facet, 'left'), mm)

/** The corner with its distances, on another facet. */
const movedTo = (point: CeilingPoint, facet: number): CeilingPoint => ({
  ...point,
  ...facetSide(facet, 'left'),
})

const SOUTH_WEST = corner(inside('south'), 600)
const SOUTH_EAST = corner(inside('south'), 4926)
const EAST = corner(inside('east'), 600)
const NORTH = corner(inside('north'), 600)
const WEST = corner(inside('west'), 600)

const FIRST = onFacet(0, -177)
const SECOND = onFacet(1)
const MIDDLE = onFacet(2)
const FOURTH = onFacet(3)
const LAST = onFacet(4)

/** The corners of the room beyond the bay, from the south wall east of it back to the west wall. */
const FAR_CORNERS = [SOUTH_EAST, EAST, NORTH, WEST]

const FULL_PANEL = [SOUTH_WEST, FIRST, SECOND, MIDDLE, FOURTH, LAST, ...FAR_CORNERS]
/** The full panel on the three facets that a bay of three takes from a bow of five. */
const ON_THREE_FACETS = [SOUTH_WEST, FIRST, movedTo(MIDDLE, 1), movedTo(LAST, 2), ...FAR_CORNERS]

const BOW = sampleBowBay({ side: 'negative' })
const BOX = sampleBoxBay({ side: 'negative' })

function panel(corners: CeilingPoint[]): FinishRegion {
  return { id: 'panel', scope: ROOM, parts: [{ kind: 'ceiling-outline', corners }] }
}

function roomWith(bay: Bay, corners: CeilingPoint[]): Project {
  return {
    ...houseProject(houseFloor([bay])),
    roomRecords: [recordOf(houseWalls())],
    finishRegions: [panel(corners)],
  }
}

type Change = Parameters<ReturnType<typeof bayDispatcher>['dispatch']>[0]

const toType = (type: string): Change => setBayType(HOUSE_FLOOR_ID, 'bay-1', type)
const TO_FOUR_FACETS: Change = setBay(HOUSE_FLOOR_ID, 'bay-1', { segments: 4 })

function apply(project: Project, change: Change): ReturnType<typeof bayDispatcher> {
  const dispatcher = bayDispatcher(project)
  expect(dispatcher.dispatch(change).status).toBe('applied')
  return dispatcher
}

function drawnSquareMeters(project: Project): number {
  const pieces = finishRegionCeiling(inputOf(project), 'panel')
  const areaMm2 = pieces.reduce((sum, piece) => sum + Math.abs(polygonArea(piece)), 0)
  return areaMm2 / SQUARE_MM_PER_SQUARE_M
}

function expectDrawn(project: Project, squareMeters: number): void {
  expect(finishRegionProblems(inputOf(project))).toEqual([])
  expect(drawnSquareMeters(project)).toBeCloseTo(squareMeters, 2)
}

describe('a ceiling panel on a bay that gets fewer facets', () => {
  it.each([
    { type: 'box-bay', squareMeters: 32.62 },
    { type: 'canted-bay', squareMeters: 31.73 },
  ])('loses the corners with no place on a $type and stays drawn', ({ type, squareMeters }) => {
    const project = roomWith(BOW, FULL_PANEL)
    expectDrawn(project, 31.48)

    apply(project, toType(type))

    expect(project.finishRegions).toStrictEqual([panel(ON_THREE_FACETS)])
    expectDrawn(project, squareMeters)
  })

  it('loses only the corner of the facet that goes with one segment fewer', () => {
    const project = roomWith(BOW, FULL_PANEL)

    apply(project, TO_FOUR_FACETS)

    const kept = [SOUTH_WEST, FIRST, SECOND, MIDDLE, FOURTH, ...FAR_CORNERS]
    expect(project.finishRegions).toStrictEqual([panel(kept)])
    expectDrawn(project, 31.47)
  })

  it('keeps every corner when each one has a place', () => {
    const project = roomWith(BOW, [SOUTH_WEST, FIRST, MIDDLE, LAST, ...FAR_CORNERS])

    apply(project, toType('box-bay'))

    expect(project.finishRegions).toStrictEqual([panel(ON_THREE_FACETS)])
    expectDrawn(project, 32.62)
  })

  it('loses corners when three can stay', () => {
    const project = roomWith(BOW, [SOUTH_WEST, SECOND, FIRST, FOURTH, EAST])

    apply(project, toType('box-bay'))

    expect(project.finishRegions).toStrictEqual([panel([SOUTH_WEST, FIRST, EAST])])
    expectDrawn(project, 1.41)
  })

  it('keeps a corner on a facet of another bay', () => {
    const other = corner(facetSide(3, 'left', 'bay-2'), 87)
    const project = roomWith(BOW, [SOUTH_WEST, FIRST, SECOND, other, EAST, NORTH])

    apply(project, toType('box-bay'))

    expect(project.finishRegions).toStrictEqual([panel([SOUTH_WEST, FIRST, other, EAST, NORTH])])
  })

  it('keeps every corner when only two would stay, and says that a wall is gone', () => {
    const project = roomWith(BOW, [SOUTH_WEST, SECOND, FIRST, FOURTH])

    apply(project, toType('box-bay'))

    const kept = [SOUTH_WEST, movedTo(SECOND, 3), FIRST, movedTo(FOURTH, 3)]
    expect(project.finishRegions).toStrictEqual([panel(kept)])
    expect(finishRegionProblems(inputOf(project))).toEqual([
      { regionId: 'panel', partIndex: 0, problem: 'wall-not-in-scope' },
    ])
  })
})

describe('a corner lost by a ceiling panel', () => {
  it('does not come back when the bay is a bow again', () => {
    const project = roomWith(BOW, FULL_PANEL)
    const dispatcher = apply(project, toType('box-bay'))

    expect(dispatcher.dispatch(toType('bow-window')).status).toBe('applied')

    const kept = [SOUTH_WEST, FIRST, MIDDLE, LAST, ...FAR_CORNERS]
    expect(project.finishRegions).toStrictEqual([panel(kept)])
    expectDrawn(project, 31.44)
  })

  it.each([
    { name: 'a change to a box bay', corners: FULL_PANEL, change: toType('box-bay'), stored: 8 },
    { name: 'one segment fewer', corners: FULL_PANEL, change: TO_FOUR_FACETS, stored: 9 },
    {
      name: 'a change that keeps every corner',
      corners: [SOUTH_WEST, SECOND, FIRST, FOURTH],
      change: toType('box-bay'),
      stored: 4,
    },
  ])('comes back with one undo of $name', ({ corners, change, stored }) => {
    const project = roomWith(BOW, corners)
    const before = structuredClone(project)
    const dispatcher = apply(project, change)
    expect(project.finishRegions?.[0]?.parts[0]).toHaveProperty('corners.length', stored)

    dispatcher.undo()

    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('a corner on a facet that the bay did not have before the change', () => {
  it('leaves the panel when the bay gains facets, so that the panel is drawn', () => {
    const project = roomWith(BOX, [SOUTH_WEST, onFacet(3), onFacet(0), EAST, NORTH])
    expect(finishRegionProblems(inputOf(project))).toEqual([
      { regionId: 'panel', partIndex: 0, problem: 'wall-not-in-scope' },
    ])

    apply(project, toType('bow-window'))

    const kept = [SOUTH_WEST, onFacet(0), EAST, NORTH]
    expect(project.finishRegions).toStrictEqual([panel(kept)])
    expectDrawn(project, 16.18)
  })
})
