import { describe, expect, it } from 'vitest'
import { both, BRICK, CREAM, facetPaint, SAGE } from '../../bay/bay-facet-paint-test-support'
import { sampleBowBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import type { FaceSpan, FinishRegion, FinishRegionPart } from '../../model/finish-regions'
import type { Project } from '../../model/types'
import {
  allBand,
  facetSide,
  facetSides,
  outsideArea,
  projectWithAreas,
  SOUTH_SIDE,
  spanBand,
} from '../testing/bay-area-fixture'
import { roomScope } from '../testing/finish-region-fixture'
import { setBayType } from './bay-commands'
import { bayDispatcher, GROUND_FLOOR_ID, storedBay } from './bay-commands-test-support'

/** Changes `bay-1` to each type in turn and gives the areas the project then holds. */
function changeTypes(project: Project, ...types: string[]): FinishRegion[] | undefined {
  const dispatcher = bayDispatcher(project)
  for (const type of types) {
    dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', type))
    expect(storedBay(project).type).toBe(type)
  }
  return project.finishRegions
}

/** The parts of the one outside area after the bay takes each type in turn. */
function partsAfter(bay: Bay, parts: FinishRegionPart[], ...types: string[]): unknown {
  const project = projectWithAreas([bay], [outsideArea(...parts)])
  return changeTypes(project, ...types)?.[0]?.parts
}

const BOX = sampleBoxBay()
const BOW = sampleBowBay()
const BOW_OF_SIX = sampleBowBay({ segments: 6 })

const TYPED_ENDS = {
  from: { from: 'start', mm: 100 },
  to: { from: 'end', mm: 200 },
} as const
const NEAR_THE_START = {
  from: { from: 'start', mm: 0 },
  to: { from: 'start', mm: 300 },
} as const
const NEAR_THE_END = {
  from: { from: 'end', mm: 300 },
  to: { from: 'end', mm: 0 },
} as const

const on = (facet: number, ends: Pick<FaceSpan, 'from' | 'to'>): FaceSpan => ({
  ...facetSide(facet),
  ...ends,
})

describe('the facets that an area lists when a box bay becomes a bow window', () => {
  it('are listed once for each new facet, at the place of the old one', () => {
    const parts = [spanBand(SOUTH_SIDE, ...facetSides(0, 1, 2))]

    expect(partsAfter(BOX, parts, 'bow-window')).toStrictEqual([
      spanBand(SOUTH_SIDE, ...facetSides(0, 1, 2, 3, 4)),
    ])
  })

  it('spread the front over the three middle facets', () => {
    const parts = [spanBand(...facetSides(1))]

    expect(partsAfter(BOX, parts, 'bow-window')).toStrictEqual([spanBand(...facetSides(1, 2, 3))])
  })
})

describe('the facets that an area lists when a bow window of five becomes a box bay', () => {
  it.each([
    { listed: [0, 1, 2, 3, 4], kept: [0, 1, 2] },
    { listed: [1, 2, 3], kept: [1] },
    { listed: [4], kept: [2] },
  ])('turn $listed into $kept', ({ listed, kept }) => {
    const parts = [spanBand(...facetSides(...listed))]

    expect(partsAfter(BOW, parts, 'box-bay')).toStrictEqual([spanBand(...facetSides(...kept))])
  })
})

describe('a front whose middle falls between two facets that an area lists', () => {
  it('takes the stretch of the nearer facet', () => {
    const parts = [spanBand(on(2, NEAR_THE_START), on(3, NEAR_THE_END))]

    expect(partsAfter(BOW_OF_SIX, parts, 'box-bay')).toStrictEqual([
      spanBand(on(1, NEAR_THE_START)),
    ])
  })

  it('takes the stretch of the farther facet when the nearer one is not listed', () => {
    const parts = [spanBand(on(3, NEAR_THE_END))]

    expect(partsAfter(BOW_OF_SIX, parts, 'box-bay')).toStrictEqual([spanBand(on(1, NEAR_THE_END))])
  })

  it('reads each side of the facets apart', () => {
    const parts = [spanBand(facetSide(2, 'left'), facetSide(3, 'right'))]

    expect(partsAfter(BOW_OF_SIX, parts, 'box-bay')).toStrictEqual([
      spanBand(facetSide(1, 'left'), facetSide(1, 'right')),
    ])
  })
})

describe('the typed ends of a stretch on a facet that spreads and comes back', () => {
  it('stand on each new facet, and a box bay made again has the stretch it had', () => {
    const project = projectWithAreas([BOX], [outsideArea(spanBand(on(1, TYPED_ENDS)))])

    expect(changeTypes(project, 'bow-window')?.[0]?.parts).toStrictEqual([
      spanBand(on(1, TYPED_ENDS), on(2, TYPED_ENDS), on(3, TYPED_ENDS)),
    ])
    expect(changeTypes(project, 'box-bay')?.[0]?.parts).toStrictEqual([spanBand(on(1, TYPED_ENDS))])
  })

  it('keeps both stretches of one side, one after the other', () => {
    const stretches = spanBand(on(1, NEAR_THE_START), on(1, NEAR_THE_END))
    const project = projectWithAreas([BOX], [outsideArea(stretches)])

    expect(changeTypes(project, 'bow-window')?.[0]?.parts).toStrictEqual([
      spanBand(
        ...[1, 2, 3].map((facet) => on(facet, NEAR_THE_START)),
        ...[1, 2, 3].map((facet) => on(facet, NEAR_THE_END)),
      ),
    ])
    expect(changeTypes(project, 'box-bay')?.[0]?.parts).toStrictEqual([stretches])
  })

  it('takes every stretch of the nearer facet and none of the farther one', () => {
    const parts = [spanBand(on(2, NEAR_THE_START), on(2, NEAR_THE_END), on(3, TYPED_ENDS))]

    expect(partsAfter(BOW_OF_SIX, parts, 'box-bay')).toStrictEqual([
      spanBand(on(1, NEAR_THE_START), on(1, NEAR_THE_END)),
    ])
  })
})

describe('the walls that a run on every face leaves out when the bay type changes', () => {
  it.each([
    { bay: BOX, type: 'bow-window', out: [1], kept: [1, 2, 3] },
    { bay: BOW, type: 'box-bay', out: [1], kept: [] },
    { bay: BOW_OF_SIX, type: 'box-bay', out: [2], kept: [] },
    { bay: BOW_OF_SIX, type: 'box-bay', out: [2, 3], kept: [1] },
  ])('turns $out of a $bay.type that becomes a $type into $kept', ({ bay, type, out, kept }) => {
    const parts = [allBand(...facetSides(...out))]

    expect(partsAfter(bay, parts, type)).toStrictEqual([allBand(...facetSides(...kept))])
  })

  it.each([
    { bay: BOX, type: 'bow-window', kept: [1, 2, 3] },
    { bay: BOW, type: 'box-bay', kept: [] },
  ])('keeps a drawn wall left out beside a $bay.type', ({ bay, type, kept }) => {
    const parts = [allBand(SOUTH_SIDE, ...facetSides(1))]

    expect(partsAfter(bay, parts, type)).toStrictEqual([
      allBand(SOUTH_SIDE, ...facetSides(...kept)),
    ])
  })
})

describe('a listed facet that no new facet takes', () => {
  it('leaves the list beside another wall', () => {
    const parts = [spanBand(SOUTH_SIDE, ...facetSides(1))]

    expect(partsAfter(BOW, parts, 'box-bay')).toStrictEqual([spanBand(SOUTH_SIDE)])
  })

  it('keeps the first stretch of a list that would be empty, past the last facet', () => {
    const project = projectWithAreas(
      [BOW],
      [outsideArea(spanBand(on(1, TYPED_ENDS), on(3, NEAR_THE_END)))],
    )

    expect(changeTypes(project, 'box-bay')?.[0]?.parts).toStrictEqual([spanBand(on(3, TYPED_ENDS))])
    expect(changeTypes(project, 'bow-window')?.[0]?.parts).toStrictEqual([
      spanBand(on(5, TYPED_ENDS)),
    ])
  })
})

describe('the border of a ceiling of a room when the bay type changes', () => {
  it('runs along the facets that take its facet', () => {
    const border = (...facets: number[]): FinishRegion => ({
      id: 'border',
      scope: roomScope('record'),
      parts: [
        {
          kind: 'ceiling-band',
          run: { kind: 'faces', spans: facetSides(...facets) },
          depthMm: 300,
        },
      ],
    })
    const project = projectWithAreas([BOX], [border(1)])

    expect(changeTypes(project, 'bow-window')).toStrictEqual([border(1, 2, 3)])
  })
})

describe('one undo step of a type change that moves paint and areas', () => {
  it('brings back the bay, the paint, and the areas, and one redo changes them again', () => {
    const project = projectWithAreas([BOW], [outsideArea(spanBand(...facetSides(1, 2, 3)))])
    project.paint = facetPaint('bay-1', [
      both(SAGE),
      both(CREAM),
      both(BRICK),
      both(SAGE),
      both(CREAM),
    ])
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'box-bay'))
    const changed = structuredClone(project)
    expect(changed.finishRegions).toStrictEqual([outsideArea(spanBand(...facetSides(1)))])

    dispatcher.undo()

    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()

    expect(project).toEqual(changed)
  })
})
