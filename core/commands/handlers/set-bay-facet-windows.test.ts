import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { SAMPLE_WINDOW, sampleBay, sampleBoxBay } from '../../bay/bay-test-support'
import type { Bay, BayFacetWindow } from '../../model/bay'
import type { RuleName } from '../../model/rejection'
import { SET_BAY_FACET_WINDOWS, setBayFacetWindows } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const CASEMENT: BayFacetWindow = {
  type: 'casement-window',
  width: 500,
  height: 1200,
  sillHeight: 700,
  offset: -100,
}
const FRONT = 1
const NAMESPACE = 'com.example'
const FACET_COUNT = 3

function storedFacets(project: ReturnType<typeof projectWithBays>): Bay['facets'] {
  return groundBays(project)?.find((bay) => bay.id === 'bay-1')?.facets
}

function bayWithoutFacetList(): Bay {
  const bay = sampleBay()
  delete bay.facets
  return bay
}

describe('setBayFacetWindows', () => {
  it('carries its type, its description, and the floor, the bay, and the facets it was given', () => {
    const facets = [{ facet: FRONT, window: CASEMENT }]

    const command = setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', facets)

    expect(command.type).toBe(SET_BAY_FACET_WINDOWS)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, bayId: 'bay-1', facets })
    expect(command.description).toBe('Change bay windows')
  })

  it('sets the window of one facet and leaves the other facets as they were', () => {
    const project = projectWithBays({ ground: [sampleBay()] })

    bayDispatcher(project).dispatch(
      setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: FRONT, window: CASEMENT }]),
    )

    expect(storedFacets(project)).toEqual([
      { window: SAMPLE_WINDOW },
      { window: CASEMENT },
      { window: SAMPLE_WINDOW },
    ])
  })

  it('sets the windows of several facets in one undo step', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)
    const everyFacet = Array.from({ length: FACET_COUNT }, (_, facet) => ({
      facet,
      window: { type: 'casement-window', height: 1200, sillHeight: 700 },
    }))

    dispatcher.dispatch(setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', everyFacet))
    expect(storedFacets(project)?.map((entry) => entry.window?.type)).toEqual([
      'casement-window',
      'casement-window',
      'casement-window',
    ])
    dispatcher.undo()

    expect(project).toEqual(before)
  })

  it('sets one window on every facet when some facets are too short for a window', () => {
    const bay = sampleBoxBay({ depth: 300, facets: [{}, {}, {}] })
    const project = projectWithBays({ ground: [bay] })
    const everyFacet = [0, 1, 2].map((facet) => ({ facet, window: SAMPLE_WINDOW }))

    bayDispatcher(project).dispatch(setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', everyFacet))

    expect(storedFacets(project)).toEqual(Array(FACET_COUNT).fill({ window: SAMPLE_WINDOW }))
  })

  it('clears the window of a facet that is given none, and keeps the extensions of its entry', () => {
    const extensions = { [NAMESPACE]: { note: 'kept' } }
    const facets = [{ window: SAMPLE_WINDOW, extensions }, { window: SAMPLE_WINDOW }, {}]
    const project = projectWithBays({ ground: [sampleBay({ facets })] })

    bayDispatcher(project).dispatch(
      setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: 0 }, { facet: FRONT }]),
    )

    expect(storedFacets(project)).toEqual([{ extensions }, {}, {}])
  })

  it('starts a list of blank entries, one for each facet, for a bay that has none', () => {
    const project = projectWithBays({ ground: [bayWithoutFacetList()] })

    bayDispatcher(project).dispatch(
      setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: FRONT, window: CASEMENT }]),
    )

    expect(storedFacets(project)).toEqual([{}, { window: CASEMENT }, {}])
  })

  it('leaves the default window, the other bays, and the other floor as they were', () => {
    const neighbor = sampleBay({ id: 'bay-neighbor', position: 1200, width: 1200 })
    const project = projectWithBays({ ground: [sampleBay(), neighbor] })
    const [bayBefore, neighborBefore] = groundBays(project) ?? []
    const upperBefore = project.floors[1]

    bayDispatcher(project).dispatch(
      setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: FRONT, window: CASEMENT }]),
    )

    const [bayAfter, neighborAfter] = groundBays(project) ?? []
    expect(bayAfter?.glazing).toEqual(bayBefore?.glazing)
    expect(neighborAfter).toBe(neighborBefore)
    expect(project.floors[1]).toBe(upperBefore)
  })
})

const REFUSED_COMMANDS: {
  label: string
  floorId?: string
  bayId?: string
  facets: Parameters<typeof setBayFacetWindows>[2]
  rule: RuleName
  cause: RegExp | string
}[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    facets: [{ facet: FRONT, window: CASEMENT }],
    rule: 'floor/missing',
    cause: /Floor floor-missing does not exist/,
  },
  {
    label: 'a bay id that is not on the floor',
    bayId: 'bay-missing',
    facets: [{ facet: FRONT, window: CASEMENT }],
    rule: 'bay/not-on-floor',
    cause: /Bay bay-missing does not exist on floor floor-ground/,
  },
  {
    label: 'a facet number past the last facet',
    facets: [{ facet: FACET_COUNT, window: CASEMENT }],
    rule: 'bay/no-such-facet',
    cause: /Bay bay-1 has no facet 3/,
  },
  {
    label: 'a negative facet number',
    facets: [{ facet: -1, window: CASEMENT }],
    rule: 'bay/no-such-facet',
    cause: /Bay bay-1 has no facet -1/,
  },
  {
    label: 'a facet named twice',
    facets: [{ facet: FRONT, window: CASEMENT }, { facet: FRONT }],
    rule: 'bay/facet-named-once',
    cause: /names facet 1 more than once/,
  },
  {
    label: 'a window too wide for a side facet, even when the front facet takes another',
    facets: [
      { facet: FRONT, window: CASEMENT },
      { facet: 0, window: { ...CASEMENT, width: 600, offset: 0 } },
    ],
    rule: 'bay/window-width',
    cause: BAY_MESSAGES.windowTooWideForTheFacet,
  },
  {
    label: 'a window narrower than the smallest opening',
    facets: [{ facet: FRONT, window: { ...CASEMENT, width: 49, offset: 0 } }],
    rule: 'bay/window-width',
    cause: BAY_MESSAGES.windowTooNarrow,
  },
  {
    label: 'an offset on a window that fills its facet',
    facets: [
      {
        facet: FRONT,
        window: { type: 'casement-window', height: 1200, sillHeight: 700, offset: 10 },
      },
    ],
    rule: 'bay/window-on-facet',
    cause: BAY_MESSAGES.windowOffTheFacet,
  },
  {
    label: 'a window that projects from the wall, such as a garden window',
    facets: [{ facet: FRONT, window: { ...CASEMENT, type: 'garden-window' } }],
    rule: 'bay/window-projects',
    cause: 'A window that projects from the wall cannot stand on a facet of a bay',
  },
]

describe('setBayFacetWindows refusals', () => {
  it.each(REFUSED_COMMANDS)(
    'refuses $label and leaves the project as it was',
    ({ floorId = GROUND_FLOOR_ID, bayId = 'bay-1', facets, rule, cause }) => {
      const project = projectWithBays({ ground: [sampleBay()] })
      const before = structuredClone(project)

      const rejection = refusalOf(
        bayDispatcher(project),
        setBayFacetWindows(floorId, bayId, facets),
      )

      expect(rejection.rule).toBe(rule)
      expectMessage(rejection, cause)
      expect(project).toEqual(before)
    },
  )
})
