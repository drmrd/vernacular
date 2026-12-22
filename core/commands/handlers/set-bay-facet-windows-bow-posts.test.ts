import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from '../../bay/bay-messages'
import { BOW_WINDOW, sampleBowBay } from '../../bay/bay-test-support'
import type { Bay, BayFacetWindow } from '../../model/bay'
import { setBayFacetWindows } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const CASEMENT: BayFacetWindow = { ...BOW_WINDOW }
const DOUBLE_HUNG: BayFacetWindow = { ...BOW_WINDOW, type: 'double-hung-window' }
const SINGLE_HUNG: BayFacetWindow = { ...BOW_WINDOW, type: 'single-hung-window' }

// The sample bow has five facets, each 522 mm long at its centerline. A post between facets is one
// member shared by both: 100 mm beside a hung-sash facet, 50 mm otherwise, so each facet gives half
// at that end (50 or 25 mm). At the host wall the first facet keeps the whole figure of its own
// sash, 100 mm hung and 50 mm otherwise. Facet 0 of an all-casement bow therefore takes a window up
// to 522 - 50 - 25 mm wide, and an interior facet 522 - 25 - 25 mm.
const WIDEST_CASEMENT_MM = 447
const WIDEST_DOUBLE_HUNG_MM = 372
const WIDEST_BESIDE_ONE_DOUBLE_HUNG_MM = 422
const WIDEST_INTERIOR_CASEMENT_MM = 472
const WIDEST_INTERIOR_DOUBLE_HUNG_MM = 422

const ALL_CASEMENT = sampleBowBay()
const ALL_DOUBLE_HUNG = sampleBowBay({
  facets: Array.from({ length: 5 }, () => ({ window: { ...DOUBLE_HUNG } })),
})
const ALL_SINGLE_HUNG = sampleBowBay({
  facets: Array.from({ length: 5 }, () => ({ window: { ...SINGLE_HUNG } })),
})
const CASEMENT_BESIDE_DOUBLE_HUNG = sampleBowBay({
  facets: [CASEMENT, DOUBLE_HUNG, CASEMENT, CASEMENT, CASEMENT].map((window) => ({ window })),
})

function setWidth(bay: Bay, facet: number, width: number) {
  const project = projectWithBays({ ground: [bay] })
  const window = { ...bay.facets?.[facet]?.window, width } as BayFacetWindow
  const command = setBayFacetWindows(GROUND_FLOOR_ID, bay.id, [{ facet, window }])
  return { project, command }
}

const CASES = [
  { label: 'a casement facet', bay: ALL_CASEMENT, facet: 0, width: WIDEST_CASEMENT_MM },
  { label: 'a double-hung facet', bay: ALL_DOUBLE_HUNG, facet: 0, width: WIDEST_DOUBLE_HUNG_MM },
  { label: 'a single-hung facet', bay: ALL_SINGLE_HUNG, facet: 0, width: WIDEST_DOUBLE_HUNG_MM },
  {
    label: 'a casement facet beside a double-hung facet',
    bay: CASEMENT_BESIDE_DOUBLE_HUNG,
    facet: 0,
    width: WIDEST_BESIDE_ONE_DOUBLE_HUNG_MM,
  },
  {
    label: 'an interior casement facet',
    bay: ALL_CASEMENT,
    facet: 2,
    width: WIDEST_INTERIOR_CASEMENT_MM,
  },
  {
    label: 'an interior double-hung facet',
    bay: ALL_DOUBLE_HUNG,
    facet: 2,
    width: WIDEST_INTERIOR_DOUBLE_HUNG_MM,
  },
]

describe('a window with a width of its own on a facet of a bow', () => {
  it.each(CASES)(
    'is accepted at the widest that fits the posts of $label',
    ({ bay, facet, width }) => {
      const { project, command } = setWidth(bay, facet, width)

      bayDispatcher(project).dispatch(command)

      expect(groundBays(project)?.[0]?.facets?.[facet]?.window?.width).toBe(width)
    },
  )

  it.each(CASES)(
    'is refused 1 mm past the widest that fits the posts of $label',
    ({ bay, facet, width }) => {
      const { project, command } = setWidth(bay, facet, width + 1)
      const before = structuredClone(project)

      const rejection = refusalOf(bayDispatcher(project), command)

      expectMessage(rejection, BAY_MESSAGES.windowTooWideForTheFacet)
      expect(project).toEqual(before)
    },
  )
})

describe('a command that names one facet of a bow', () => {
  // Pin: naming a facet checks only that facet, so a command that makes a neighbor double-hung is
  // accepted even though the wider post leaves an unnamed neighbor's window too wide for its facet.
  it('is accepted when the unnamed facet beside it holds a window that no longer fits', () => {
    const fitsBesideCasement = { ...CASEMENT, width: WIDEST_CASEMENT_MM }
    const bay = sampleBowBay({
      facets: [fitsBesideCasement, CASEMENT, CASEMENT, CASEMENT, CASEMENT].map((window) => ({
        window,
      })),
    })
    const project = projectWithBays({ ground: [bay] })
    const command = setBayFacetWindows(GROUND_FLOOR_ID, bay.id, [{ facet: 1, window: DOUBLE_HUNG }])

    bayDispatcher(project).dispatch(command)

    const stored = groundBays(project)?.[0]?.facets
    expect(stored?.[1]?.window?.type).toBe('double-hung-window')
    expect(stored?.[0]?.window?.width).toBe(WIDEST_CASEMENT_MM)
  })
})
