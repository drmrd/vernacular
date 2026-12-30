// The count of the finish areas that a new bay type leaves with no drawn part (ADR-0306). Unless a
// test says other, a bow window of five facets becomes a box bay, which has a place for its facets
// 0, 2, and 4.

import { describe, expect, it } from 'vitest'
import { projectWithBays } from '../commands/handlers/bay-commands-test-support'
import {
  allBand,
  facetSide,
  outsideArea,
  projectWithAreas,
  spanBand,
} from '../commands/testing/bay-area-fixture'
import { roomScope } from '../commands/testing/finish-region-fixture'
import { areasNoLongerDrawn } from '../index'
import type { Bay } from '../model/bay'
import type {
  CeilingLine,
  CeilingPoint,
  FinishRegion,
  FinishRegionPart,
  OutlineCorner,
  WallFaceId,
} from '../model/finish-regions'
import type { Project } from '../model/types'
import { sampleBay, sampleBoxBay, sampleBowBay } from './bay-test-support'

const BOW = sampleBowBay()

const CORNERS: OutlineCorner[] = [
  { along: { from: 'start', mm: 50 }, up: { from: 'bottom', mm: 200 } },
  { along: { from: 'end', mm: 50 }, up: { from: 'bottom', mm: 200 } },
  { along: { from: 'center', mm: 0 }, up: { from: 'top', mm: 100 } },
]

const facet = (number: number): WallFaceId => facetSide(number, 'left')

const inside = (wallId: string): WallFaceId => ({ wallId, side: 'left' })

const SOUTH = inside('south')

const outlineOn = (face: WallFaceId): FinishRegionPart => ({
  kind: 'outline',
  ...face,
  corners: CORNERS,
})

const pointOn = (face: WallFaceId): CeilingPoint => ({
  ...face,
  along: { from: 'start', mm: 87 },
  inMm: 600,
})

const line = (from: WallFaceId, to: WallFaceId): CeilingLine => ({
  from: pointOn(from),
  to: pointOn(to),
})

const DRAWN_LINE = line(SOUTH, inside('east'))

const ceilingSides = (...lines: CeilingLine[]): FinishRegionPart => ({
  kind: 'ceiling-side',
  lines,
})

const ceilingOutline = (...faces: WallFaceId[]): FinishRegionPart => ({
  kind: 'ceiling-outline',
  corners: faces.map(pointOn),
})

/** The panel of a room with this bay: a corner on each facet and four on the walls beyond it. */
const PANEL = ceilingOutline(
  SOUTH,
  ...[0, 1, 2, 3, 4].map(facet),
  SOUTH,
  inside('east'),
  inside('north'),
  inside('west'),
)

function roomArea(part: FinishRegionPart): FinishRegion {
  return { id: 'ceiling-panel', scope: roomScope('parlor'), parts: [part] }
}

interface Choice {
  project: Project
  bay?: Bay
  typeId?: string
}

function expectCount({ project, bay = BOW, typeId = 'box-bay' }: Choice, count: number): void {
  const copy = structuredClone(project)

  expect(areasNoLongerDrawn(project, bay, typeId)).toBe(count)
  expect(project).toEqual(copy)
}

const LOST_AREAS = [
  { area: 'an outline on facet 1', region: outsideArea(outlineOn(facet(1))) },
  { area: 'a band on facets 1 and 3', region: outsideArea(spanBand(facet(1), facet(3))) },
  {
    area: 'a band on facet 1 and on facet 5, which was not there',
    region: outsideArea(spanBand(facet(1), facet(5))),
  },
  {
    area: 'a ceiling band on facet 1',
    region: roomArea({
      kind: 'ceiling-band',
      run: { kind: 'faces', spans: [facet(1)] },
      depthMm: 300,
    }),
  },
  {
    area: 'two ceiling lines, one from facet 1',
    region: roomArea(ceilingSides(DRAWN_LINE, line(facet(1), inside('north')))),
  },
  {
    area: 'two ceiling lines, one to facet 1',
    region: roomArea(ceilingSides(DRAWN_LINE, line(inside('north'), facet(1)))),
  },
  {
    area: 'a ceiling outline that would keep two corners',
    region: roomArea(ceilingOutline(SOUTH, facet(1), facet(0), facet(3))),
  },
  {
    area: 'outlines on facets 1 and 3',
    region: outsideArea(outlineOn(facet(1)), outlineOn(facet(3))),
  },
  {
    area: 'outlines on facet 5, which was not there, and on facet 1',
    region: outsideArea(outlineOn(facet(5)), outlineOn(facet(1))),
  },
]

const COUNTED_OUT_AREAS = [
  { area: 'a ceiling panel that keeps enough corners', region: roomArea(PANEL) },
  { area: 'an outline on facet 0', region: outsideArea(outlineOn(facet(0))) },
  { area: 'an outline on facet 2', region: outsideArea(outlineOn(facet(2))) },
  { area: 'an outline on facet 4', region: outsideArea(outlineOn(facet(4))) },
  { area: 'a band on the south wall and facet 1', region: outsideArea(spanBand(SOUTH, facet(1))) },
  { area: 'a band on all walls but facet 1', region: outsideArea(allBand(facet(1))) },
  {
    area: 'outlines on facet 1 and on the south wall',
    region: outsideArea(outlineOn(facet(1)), outlineOn(SOUTH)),
  },
  { area: 'an outline on facet 5, which was not there', region: outsideArea(outlineOn(facet(5))) },
  {
    area: 'an outline on facet 4 of another bay',
    region: outsideArea(outlineOn(facetSide(4, 'left', 'bay-2'))),
  },
]

describe('the finish areas that are no longer drawn after a new bay type', () => {
  it.each(LOST_AREAS)('include $area', ({ region }) => {
    expectCount({ project: projectWithAreas([BOW], [region]) }, 1)
  })

  it.each(COUNTED_OUT_AREAS)('do not include $area', ({ region }) => {
    expectCount({ project: projectWithAreas([BOW], [region]) }, 0)
  })

  it('are counted one by one', () => {
    const frieze = { ...outsideArea(outlineOn(facet(3))), id: 'frieze' }
    const project = projectWithAreas([BOW], [outsideArea(outlineOn(facet(1))), frieze])

    expectCount({ project }, 2)
  })

  it('are counted when another area is drawn again by the same change', () => {
    const panel = roomArea(ceilingOutline(SOUTH, facet(5), inside('east'), inside('north')))
    const project = projectWithAreas([BOW], [panel, outsideArea(outlineOn(facet(1)))])

    expectCount({ project }, 1)
  })
})

describe('a type change that leaves every finish area as drawn as it was', () => {
  it.each([
    { change: 'a canted bay to a box bay', bay: sampleBay(), type: 'box-bay' },
    { change: 'a box bay to a bow window', bay: sampleBoxBay(), type: 'bow-window' },
  ])('counts none from $change', ({ bay, type }) => {
    const project = projectWithAreas([bay], [outsideArea(outlineOn(facet(1)))])

    expectCount({ project, bay, typeId: type }, 0)
  })

  it('counts none in a project with no finish areas', () => {
    expectCount({ project: projectWithBays({ ground: [BOW] }) }, 0)
  })

  it('counts none when another bay, on another floor, has the same id', () => {
    const project: Project = {
      ...projectWithBays({ ground: [BOW], upper: [sampleBowBay()] }),
      finishRegions: [outsideArea(outlineOn(facet(4)))],
    }

    expectCount({ project }, 0)
  })
})
