import { describe, expect, it } from 'vitest'
import { sampleBowBay } from '../../bay/bay-test-support'
import {
  allBand,
  facetSides,
  outsideArea,
  projectWithAreas,
  SOUTH_SIDE,
  spanBand,
} from '../testing/bay-area-fixture'
import { setBay, type BayChanges } from './bay-commands'
import { bayDispatcher, GROUND_FLOOR_ID, storedBay } from './bay-commands-test-support'

/** A project with a bow window of `segments` facets and one outside area with the parts. */
function projectWithBow(segments: number, ...parts: Parameters<typeof outsideArea>) {
  return projectWithAreas([sampleBowBay({ segments })], [outsideArea(...parts)])
}

/** Changes the bay and checks that the change was made. */
function changeBay(dispatcher: ReturnType<typeof bayDispatcher>, changes: BayChanges): void {
  const outcome = dispatcher.dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', changes))
  expect(outcome.status).toBe('applied')
}

describe('the facets that an area lists when a bow window gets fewer segments', () => {
  it('keep their numbers, and one undo brings back the ones that went', () => {
    const project = projectWithBow(
      5,
      spanBand(...facetSides(0, 1, 2, 3, 4)),
      allBand(...facetSides(1, 4)),
    )
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)

    changeBay(dispatcher, { segments: 3 })

    expect(project.finishRegions).toStrictEqual([
      outsideArea(spanBand(...facetSides(0, 1, 2)), allBand(...facetSides(1))),
    ])

    dispatcher.undo()

    expect(project).toEqual(before)
  })

  it('keep a stretch that would go alone past the last facet, also back at five', () => {
    const project = projectWithBow(5, spanBand(...facetSides(4)))
    const dispatcher = bayDispatcher(project)

    changeBay(dispatcher, { segments: 3 })

    expect(project.finishRegions).toStrictEqual([outsideArea(spanBand(...facetSides(3)))])

    changeBay(dispatcher, { segments: 5 })

    expect(project.finishRegions).toStrictEqual([outsideArea(spanBand(...facetSides(5)))])
  })
})

describe('the facets that an area lists when a bow window keeps or gains its facets', () => {
  it('stay as they are when the bay gets more segments', () => {
    const parts = [spanBand(...facetSides(0, 1, 2)), allBand(...facetSides(2))]
    const project = projectWithBow(3, ...parts)

    changeBay(bayDispatcher(project), { segments: 5 })

    expect(storedBay(project).segments).toBe(5)
    expect(project.finishRegions).toStrictEqual([outsideArea(...parts)])
  })

  it('are not touched by a change of the width, also a facet that the bay does not have', () => {
    const project = projectWithBow(5, spanBand(SOUTH_SIDE, ...facetSides(5)))
    const areas = project.finishRegions

    changeBay(bayDispatcher(project), { width: 2600 })

    expect(storedBay(project).width).toBe(2600)
    expect(project.finishRegions).toBe(areas)
    expect(areas).toStrictEqual([outsideArea(spanBand(SOUTH_SIDE, ...facetSides(5)))])
  })
})
