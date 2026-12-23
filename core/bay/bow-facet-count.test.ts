import { describe, expect, it } from 'vitest'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  groundBays,
  projectWithBays,
} from '../commands/handlers/bay-commands-test-support'
import { setBay } from '../commands/handlers/bay-commands'
import type { Bay, BayFacet } from '../model/bay'
import { sampleBay, sampleBowBay } from './bay-test-support'

const DEFAULT_WINDOW = { type: 'casement-window', height: 1200, sillHeight: 700 }
const GLAZING = { ...DEFAULT_WINDOW, jamb: 100 }
const CUSTOM_WINDOW = { type: 'picture-window', width: 500, height: 900, sillHeight: 900 }

const FACETS: BayFacet[] = [
  { window: { ...CUSTOM_WINDOW } },
  {},
  { window: { ...DEFAULT_WINDOW, width: 300, offset: 20 } },
  { window: { ...DEFAULT_WINDOW } },
  { window: { ...CUSTOM_WINDOW, height: 800 } },
]

function defaultWindows(count: number): BayFacet[] {
  return Array.from({ length: count }, () => ({ window: { ...DEFAULT_WINDOW } }))
}

function bowWithoutFacetList(): Bay {
  const { facets, ...bow } = sampleBowBay({ glazing: GLAZING })
  void facets
  return bow
}

function changeCount(bow: Bay, segments: number) {
  const project = projectWithBays({ ground: [bow] })
  const dispatcher = bayDispatcher(project)
  dispatcher.dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { segments }))
  return { project, dispatcher, changed: groundBays(project)?.[0] }
}

describe('a change of the facet count of a bow, taken back', () => {
  it.each([3, 8])(
    'is one undo step that restores the windows of every facet for a count of %i',
    (count) => {
      const bow = sampleBowBay({ glazing: GLAZING, facets: structuredClone(FACETS) })
      const { project, dispatcher } = changeCount(bow, count)

      dispatcher.undo()

      expect(groundBays(project)?.[0]).toEqual(bow)
    },
  )

  it('leaves exactly one entry for each facet of the new count', () => {
    const bow = sampleBowBay({ glazing: GLAZING, facets: structuredClone(FACETS) })

    expect(changeCount(bow, 3).changed?.facets).toHaveLength(3)
    expect(changeCount(bow, 8).changed?.facets).toHaveLength(8)
  })
})

describe('a change of the facet count of a bow that has no list of facet windows', () => {
  it('leaves the list absent when the count falls', () => {
    const { changed } = changeCount(bowWithoutFacetList(), 3)

    expect(changed?.segments).toBe(3)
    expect(changed !== undefined && 'facets' in changed).toBe(false)
  })

  it('writes a blank entry for each existing facet and the default window for each added one when the count rises', () => {
    const { changed } = changeCount(bowWithoutFacetList(), 7)

    expect(changed?.facets).toEqual([{}, {}, {}, {}, {}, ...defaultWindows(2)])
  })
})

describe('a change that keeps the facet count of a bay with no list of facet windows', () => {
  const { facets, ...cantedWithoutFacetList } = sampleBay()
  void facets

  it.each([
    ['bow', bowWithoutFacetList()],
    ['canted bay', cantedWithoutFacetList],
  ])('leaves the list absent on a %s whose width changes', (_, bay) => {
    const project = projectWithBays({ ground: [bay] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { width: 2500 }))

    const changed = groundBays(project)?.[0]
    expect(changed?.width).toBe(2500)
    expect(changed !== undefined && 'facets' in changed).toBe(false)
  })
})
