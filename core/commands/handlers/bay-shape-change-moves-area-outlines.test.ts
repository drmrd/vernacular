import { describe, expect, it } from 'vitest'
import { sampleBowBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import type {
  CeilingPoint,
  FinishRegion,
  FinishRegionPart,
  OutlineCorner,
  WallFaceId,
} from '../../model/finish-regions'
import type { Project } from '../../model/types'
import {
  facetSide,
  outsideArea,
  projectWithAreas,
  SOUTH_SIDE,
  spanBand,
} from '../testing/bay-area-fixture'
import { roomScope } from '../testing/finish-region-fixture'
import { setBay, setBayType, type BayChanges } from './bay-commands'
import { bayDispatcher, GROUND_FLOOR_ID, storedBay } from './bay-commands-test-support'

const BOX = sampleBoxBay()
const BOW = sampleBowBay()
const BOW_OF_FOUR = sampleBowBay({ segments: 4 })
const BOW_OF_SIX = sampleBowBay({ segments: 6 })

const CORNERS: OutlineCorner[] = [
  { along: { from: 'start', mm: 100 }, up: { from: 'bottom', mm: 200 } },
  { along: { from: 'end', mm: 150 }, up: { from: 'top', mm: 100 } },
  { along: { from: 'center', mm: -50 }, up: { from: 'center', mm: 250 } },
]

const outlineOn = (face: WallFaceId): FinishRegionPart => ({
  kind: 'outline',
  ...face,
  corners: CORNERS,
})

/** An outline on the left side of a facet, so that a side that is not kept shows. */
const outlineOnFacet = (facet: number): FinishRegionPart => outlineOn(facetSide(facet, 'left'))

function changeType(dispatcher: ReturnType<typeof bayDispatcher>, type: string): void {
  const outcome = dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', type))
  expect(outcome.status).toBe('applied')
}

function changeBay(dispatcher: ReturnType<typeof bayDispatcher>, changes: BayChanges): void {
  const outcome = dispatcher.dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', changes))
  expect(outcome.status).toBe('applied')
}

function projectWithParts(bay: Bay, ...parts: FinishRegionPart[]): Project {
  return projectWithAreas([bay], [outsideArea(...parts)])
}

describe('a shape on a facet when the bay type changes', () => {
  it.each([
    { bay: BOX, type: 'bow-window', from: 1, to: 2, facets: 5 },
    { bay: BOW, type: 'box-bay', from: 2, to: 1, facets: 3 },
    { bay: BOW, type: 'box-bay', from: 4, to: 2, facets: 3 },
    { bay: BOW_OF_SIX, type: 'box-bay', from: 3, to: 1, facets: 3 },
    { bay: BOW_OF_FOUR, type: 'bow-window', from: 1, to: 1, facets: 5 },
    { bay: BOW_OF_FOUR, type: 'bow-window', from: 2, to: 2, facets: 5 },
  ])(
    'goes from facet $from to facet $to of a $type with $facets facets',
    ({ bay, type, from, to, facets }) => {
      const project = projectWithParts(bay, outlineOnFacet(from))

      changeType(bayDispatcher(project), type)

      expect(storedBay(project).facets).toHaveLength(facets)
      expect(project.finishRegions).toStrictEqual([outsideArea(outlineOnFacet(to))])
    },
  )
})

/** An outline on the second facet of a bow window, between two parts on the drawn wall. */
function partsAroundOutline(facet: number): FinishRegionPart[] {
  return [spanBand(SOUTH_SIDE), outlineOnFacet(facet), outlineOn(SOUTH_SIDE)]
}

describe('a shape on a facet that no new facet takes', () => {
  it('stays in its place among the parts, past the last facet, also back on a bow', () => {
    const project = projectWithParts(BOW, ...partsAroundOutline(1))
    const dispatcher = bayDispatcher(project)

    changeType(dispatcher, 'box-bay')

    expect(project.finishRegions).toStrictEqual([outsideArea(...partsAroundOutline(3))])

    changeType(dispatcher, 'bow-window')

    expect(project.finishRegions).toStrictEqual([outsideArea(...partsAroundOutline(5))])
  })
})

describe('a shape on a facet when a bow window gets another number of segments', () => {
  it('goes past the last facet when its facet goes', () => {
    const project = projectWithParts(BOW, outlineOnFacet(4))

    changeBay(bayDispatcher(project), { segments: 3 })

    expect(project.finishRegions).toStrictEqual([outsideArea(outlineOnFacet(3))])
  })

  it('keeps its facet number when the bay gains facets', () => {
    const project = projectWithParts(sampleBowBay({ segments: 3 }), outlineOnFacet(2))

    changeBay(bayDispatcher(project), { segments: 5 })

    expect(storedBay(project).segments).toBe(5)
    expect(project.finishRegions).toStrictEqual([outsideArea(outlineOnFacet(2))])
  })
})

const atStart = (face: WallFaceId, mm: number, inMm?: number): CeilingPoint => ({
  ...face,
  along: { from: 'start', mm },
  ...(inMm !== undefined && { inMm }),
})

function ceilingArea(part: FinishRegionPart): FinishRegion {
  return { id: 'medallion', scope: roomScope('record'), parts: [part] }
}

describe('the points of a ceiling on the facets of a bay whose type changes', () => {
  it('move the corners of a ceiling outline, each with its distances', () => {
    const corners = (second: number): FinishRegion =>
      ceilingArea({
        kind: 'ceiling-outline',
        corners: [
          atStart(SOUTH_SIDE, 500, 900),
          atStart(facetSide(0), 100),
          atStart(facetSide(second), 200, 300),
        ],
      })
    const project = projectWithAreas([BOX], [corners(1)])

    changeType(bayDispatcher(project), 'bow-window')

    expect(project.finishRegions).toStrictEqual([corners(2)])
  })

  it('move both ends of a line across the ceiling', () => {
    const line = (from: number, to: number): FinishRegion =>
      ceilingArea({
        kind: 'ceiling-side',
        lines: [{ from: atStart(facetSide(from), 100, 300), to: atStart(facetSide(to), 200, 400) }],
      })
    const project = projectWithAreas([BOX], [line(2, 1)])

    changeType(bayDispatcher(project), 'bow-window')

    expect(project.finishRegions).toStrictEqual([line(4, 2)])
  })

  it.each(['from', 'to'] as const)(
    'move only the %s end of a line whose other end is on the drawn wall',
    (end) => {
      const line = (facet: number): FinishRegion => {
        const onBay = atStart(facetSide(facet), 100, 300)
        const onWall = atStart(SOUTH_SIDE, 200, 400)
        const ends = end === 'from' ? { from: onBay, to: onWall } : { from: onWall, to: onBay }
        return ceilingArea({ kind: 'ceiling-side', lines: [ends] })
      }
      const project = projectWithAreas([BOX], [line(1)])

      changeType(bayDispatcher(project), 'bow-window')

      expect(project.finishRegions).toStrictEqual([line(2)])
    },
  )

  it('put only the corner that has no place past the last facet when fewer than three corners would stay', () => {
    const corners = (second: number): FinishRegion =>
      ceilingArea({
        kind: 'ceiling-outline',
        corners: [
          atStart(SOUTH_SIDE, 500, 900),
          atStart(facetSide(second), 200, 300),
          atStart(facetSide(0), 100),
        ],
      })
    const project = projectWithAreas([BOW], [corners(1)])

    changeType(bayDispatcher(project), 'box-bay')

    expect(project.finishRegions).toStrictEqual([corners(3)])
  })
})

describe('shapes and ceiling points that are not on the bay whose type changes', () => {
  it('keep the same area object', () => {
    const otherBay = facetSide(1, 'right', 'bay-2')
    const corners = [atStart(SOUTH_SIDE, 500), atStart(otherBay, 100, 300)]
    const area = outsideArea(
      outlineOn(SOUTH_SIDE),
      outlineOn(otherBay),
      { kind: 'ceiling-side', lines: [{ from: atStart(SOUTH_SIDE, 0), to: atStart(otherBay, 0) }] },
      { kind: 'ceiling-outline', corners },
    )
    const before = structuredClone(area)
    const project = projectWithAreas([BOX], [area])

    changeType(bayDispatcher(project), 'bow-window')

    expect(project.finishRegions?.[0]).toBe(area)
    expect(area).toStrictEqual(before)
  })
})

describe('one undo step of a type change that moves a shape', () => {
  it.each([
    { bay: BOX, type: 'bow-window', from: 1, to: 2 },
    { bay: BOW, type: 'box-bay', from: 1, to: 3 },
  ])('brings back a $bay.type that became a $type with its shape', ({ bay, type, from, to }) => {
    const project = projectWithParts(bay, outlineOnFacet(from))
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    changeType(dispatcher, type)
    expect(project.finishRegions).toStrictEqual([outsideArea(outlineOnFacet(to))])

    dispatcher.undo()

    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
