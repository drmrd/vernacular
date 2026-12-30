import { describe, expect, it } from 'vitest'
import { SAGE } from '../../bay/bay-facet-paint-test-support'
import { sampleBay, sampleBowBay } from '../../bay/bay-test-support'
import type { Bay } from '../../model/bay'
import { createWall } from '../../model/factories'
import type { FinishRegion, WallFaceId } from '../../model/finish-regions'
import type { Project } from '../../model/types'
import {
  facetSide,
  facetSides,
  outsideArea,
  projectWithAreas,
  SOUTH_SIDE,
  spanBand,
} from '../testing/bay-area-fixture'
import { regionKey } from '../testing/finish-region-fixture'
import { setBayType } from './bay-commands'
import {
  bayDispatcher,
  GROUND_FLOOR_ID,
  projectWithBays,
  refusalOf,
  storedBay,
} from './bay-commands-test-support'

/** Changes the type of the first bay with the id and checks that the change was made. */
function changeType(project: Project, type: string, bayId = 'bay-1'): void {
  bayDispatcher(project).dispatch(setBayType(GROUND_FLOOR_ID, bayId, type))
  expect(storedBay(project, bayId).type).toBe(type)
}

/** A named area with extension data: a band on the listed walls and one on all but some. */
function namedArea(listed: WallFaceId[], leftOut: WallFaceId[]): FinishRegion {
  const bottom = { from: 'center' as const, mm: -150 }
  const top = { from: 'top' as const, mm: 100 }
  return {
    ...outsideArea(
      { kind: 'band', run: { kind: 'faces', spans: listed }, bottom, top },
      { kind: 'band', run: { kind: 'all', except: leftOut }, bottom, top },
    ),
    name: 'Wainscot',
    extensions: { example: { keep: true } },
  }
}

describe('an area beside the bay whose type changes', () => {
  it('keeps everything but the names of the facets of that bay', () => {
    const b1 = (facet: number): WallFaceId => facetSide(facet, 'right', 'b1')
    const b10 = (facet: number): WallFaceId => facetSide(facet, 'right', 'b10')
    const neighbor = sampleBay({ id: 'b10', position: 1000, width: 1000 })
    const frieze = { ...outsideArea(spanBand(b10(2), SOUTH_SIDE)), id: 'frieze' }
    const project = projectWithAreas(
      [sampleBowBay({ id: 'b1' }), neighbor],
      [namedArea([b10(1), b1(2), SOUTH_SIDE, b1(4)], [b1(2), b10(1)]), frieze],
    )
    project.paint = { [regionKey('wainscot')]: SAGE }

    changeType(project, 'box-bay', 'b1')

    expect(project.finishRegions).toStrictEqual([
      namedArea([b10(1), b1(1), SOUTH_SIDE, b1(2)], [b1(1), b10(1)]),
      frieze,
    ])
    expect(project.finishRegions?.[1]).toBe(frieze)
    expect(project.paint).toEqual({ [regionKey('wainscot')]: SAGE })
  })
})

describe('a type change that leaves every area as it is', () => {
  it.each([
    { named: 'its three facets', spans: facetSides(0, 1, 2), bay: sampleBay() },
    {
      named: 'a drawn wall and a facet that it does not have',
      spans: [SOUTH_SIDE, ...facetSides(3)],
      bay: sampleBay(),
    },
    { named: 'only a drawn wall', spans: [SOUTH_SIDE], bay: sampleBowBay() },
  ])('keeps the list itself for an area that names $named', ({ spans, bay }) => {
    const areas = [outsideArea(spanBand(...spans))]
    const project = projectWithAreas([bay], areas)

    changeType(project, 'box-bay')

    expect(project.finishRegions).toBe(areas)
    expect(areas).toStrictEqual([outsideArea(spanBand(...spans))])
  })

  it('gives a project with no areas no list', () => {
    const project = projectWithBays({ ground: [sampleBowBay()] })

    changeType(project, 'box-bay')

    expect('finishRegions' in project).toBe(false)
  })

  it('keeps the list when the change is refused', () => {
    const areas = [outsideArea(spanBand(...facetSides(0, 1, 2, 3, 4)))]
    const project = projectWithAreas([sampleBowBay({ width: 1500, depth: 740 })], areas)

    const refusal = refusalOf(
      bayDispatcher(project),
      setBayType(GROUND_FLOOR_ID, 'bay-1', 'canted-bay'),
    )

    expect(refusal.rule).toBe('bay/front')
    expect(project.finishRegions).toBe(areas)
    expect(areas).toStrictEqual([outsideArea(spanBand(...facetSides(0, 1, 2, 3, 4)))])
  })

  it('keeps the list when a second bay has the same id', () => {
    const areas = [outsideArea(spanBand(...facetSides(0, 1, 2, 3, 4)))]
    const onTheNorthWall: Bay = sampleBowBay({ hostWallId: 'north', position: 2000 })
    const project = projectWithAreas([sampleBowBay(), onTheNorthWall], areas)
    const north = createWall({ x: 8000, y: 6000 }, { x: 0, y: 6000 }, { id: 'north' })
    project.floors = project.floors.map((floor) =>
      floor.id === GROUND_FLOOR_ID ? { ...floor, walls: [...floor.walls, north] } : floor,
    )

    changeType(project, 'box-bay')

    expect(project.finishRegions).toBe(areas)
    expect(areas).toStrictEqual([outsideArea(spanBand(...facetSides(0, 1, 2, 3, 4)))])
  })
})
