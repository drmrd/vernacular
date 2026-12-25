import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES, type BayMessage } from '../../bay/bay-messages'
import {
  BOW_WINDOW,
  SAMPLE_WINDOW,
  sampleBay,
  sampleBowBay,
  sampleBoxBay,
} from '../../bay/bay-test-support'
import { facetLengths } from '../../bay/bay-facets'
import { facetClearSpan, hostedOn } from '../../bay/bay-window-rules'
import type { Bay, BayFacetWindow } from '../../model/bay'
import type { Floor } from '../../model/types'
import { addBay, setBay, setBayFacetWindows, type BayChanges } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  groundBays,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const FRONT = 1
const START_SIDE = 0

/** One facet of a bay on a live project, to change its window and to read what is stored. */
function facetOf(bay: Bay, facet: number) {
  const project = projectWithBays({ ground: [bay] })
  const dispatcher = bayDispatcher(project)
  const set = (window: BayFacetWindow) =>
    setBayFacetWindows(GROUND_FLOOR_ID, bay.id, [{ facet, window }])
  const stored = () => groundBays(project)?.[0]?.facets?.[facet]?.window

  return {
    stored,
    resize(changes: BayChanges) {
      dispatcher.dispatch(setBay(GROUND_FLOOR_ID, bay.id, changes))
      expect(groundBays(project)?.[0]).toMatchObject(changes)
    },
    accept(window: BayFacetWindow) {
      dispatcher.dispatch(set(window))
      expect(stored()).toEqual(window)
    },
    refuse(window: BayFacetWindow, message: BayMessage) {
      const before = structuredClone(project)
      expectMessage(refusalOf(dispatcher, set(window)), message)
      expect(project).toEqual(before)
    },
  }
}

/** A facet that got the window while the window fitted, on a bay that was then resized. */
function resized(handle: ReturnType<typeof facetOf>, window: BayFacetWindow, changes: BayChanges) {
  handle.accept(window)
  handle.resize(changes)
  expect(handle.stored()).toEqual(window)
  return handle
}

// The front of the sample bay is 1200 mm long, and 900 mm between its jambs of 150 mm. At a width
// of 2100 mm it is 900 mm long and 600 mm between the jambs.
const WIDE = { ...SAMPLE_WINDOW, width: 900 }
const narrowedUnder = (window: BayFacetWindow) =>
  resized(facetOf(sampleBay(), FRONT), window, { width: 2100 })

describe('a facet window that a resize left too wide', () => {
  it.each([{ height: 1400 }, { sillHeight: 500 }, { type: 'casement-window' }])(
    'takes the change %o and keeps its width',
    (change) => {
      narrowedUnder(WIDE).accept({ ...WIDE, ...change })
    },
  )

  it('is made narrower in steps, and not wider again on the way', () => {
    const front = narrowedUnder(WIDE)

    front.accept({ ...WIDE, width: 800 })
    front.refuse({ ...WIDE, width: 850 }, BAY_MESSAGES.windowTooWideForTheFacet)
    front.accept({ ...WIDE, width: 700 })
    front.accept({ ...WIDE, width: 600 })
    front.refuse({ ...WIDE, width: 610 }, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('is refused wider than it is stored', () => {
    narrowedUnder(WIDE).refuse({ ...WIDE, width: 950 }, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it.each([
    {
      what: 'a window that projects',
      change: { type: 'garden-window' },
      message: BAY_MESSAGES.projectingWindowOnAFacet,
    },
    {
      what: 'a height of 0',
      change: { height: 0 },
      message: BAY_MESSAGES.windowHeightNotPositive,
    },
  ])('is still refused $what', ({ change, message }) => {
    narrowedUnder(WIDE).refuse({ ...WIDE, ...change }, message)
  })
})

// At a width of 2400 mm this window leaves 100 mm on each side of it, so its offset fits. At 2100
// mm it is wider than the 600 mm between the jambs, and no offset fits.
const OFF_CENTER = { ...SAMPLE_WINDOW, width: 700, offset: 100 }

describe('a facet window that a resize left too wide and off its facet', () => {
  it('takes a new height and keeps its width and offset', () => {
    narrowedUnder(OFF_CENTER).accept({ ...OFF_CENTER, height: 1400 })
  })

  it.each([120, -120])('is refused an offset of %i mm, further out than it is', (offset) => {
    narrowedUnder(OFF_CENTER).refuse({ ...OFF_CENTER, offset }, BAY_MESSAGES.windowOffTheFacet)
  })

  it('is moved toward the middle in steps, and not out again on the way', () => {
    const front = narrowedUnder(OFF_CENTER)

    front.accept({ ...OFF_CENTER, offset: 50 })
    front.refuse({ ...OFF_CENTER, offset: 80 }, BAY_MESSAGES.windowOffTheFacet)
    front.accept({ ...OFF_CENTER, offset: 0 })
  })
})

describe('a facet window that is judged as new', () => {
  it('is refused on a bay that is added with it, too wide for the facet', () => {
    const project = projectWithBays()
    const bay = sampleBay({ width: 2100, facets: [{}, { window: WIDE }, {}] })

    const refusal = refusalOf(bayDispatcher(project), addBay(GROUND_FLOOR_ID, bay))

    expectMessage(refusal, BAY_MESSAGES.windowTooWideForTheFacet)
    expect(groundBays(project)).toBeUndefined()
  })

  it('is refused when it fits and is made too wide', () => {
    const front = facetOf(sampleBay(), FRONT)
    front.accept({ ...SAMPLE_WINDOW, width: 800 })

    front.refuse({ ...SAMPLE_WINDOW, width: 901 }, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('is refused too wide on a facet of a narrowed bay that had no window', () => {
    const facets = [{ window: SAMPLE_WINDOW }, {}, { window: SAMPLE_WINDOW }]
    const front = facetOf(sampleBay({ width: 2100, facets }), FRONT)

    front.refuse({ ...SAMPLE_WINDOW, width: 610 }, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('is refused when it is the second of two named facets and the first one fits', () => {
    const bay = sampleBay()
    const project = projectWithBays({ ground: [bay] })
    const before = structuredClone(project)
    const change = setBayFacetWindows(GROUND_FLOOR_ID, bay.id, [
      { facet: START_SIDE, window: { ...SAMPLE_WINDOW, height: 1400 } },
      { facet: FRONT, window: { ...SAMPLE_WINDOW, width: 901 } },
    ])

    expectMessage(refusalOf(bayDispatcher(project), change), BAY_MESSAGES.windowTooWideForTheFacet)
    expect(project).toEqual(before)
  })

  it('is refused a type whose wider post leaves no room for a window that fits exactly', () => {
    const bay = sampleBowBay()
    const floor = projectWithBays({ ground: [bay] }).floors[0] as Floor
    const length = facetLengths(bay)[0] as number
    const { width } = facetClearSpan(hostedOn(bay, floor), 0, length)
    const exact = { ...BOW_WINDOW, width }
    const first = facetOf(bay, 0)
    first.accept(exact)

    first.refuse({ ...exact, type: 'double-hung-window' }, BAY_MESSAGES.windowTooWideForTheFacet)
  })
})

describe('a stored facet window narrower than the smallest opening', () => {
  it('takes a new height and a width nearer 50 mm, and no narrower one', () => {
    const sliver = { ...SAMPLE_WINDOW, width: 40 }
    const facets = [{ window: SAMPLE_WINDOW }, { window: sliver }, { window: SAMPLE_WINDOW }]
    const front = facetOf(sampleBay({ facets }), FRONT)

    front.accept({ ...sliver, height: 1400 })
    front.refuse({ ...sliver, width: 30 }, BAY_MESSAGES.windowTooNarrow)
    front.accept({ ...sliver, width: 45 })
  })
})

describe('a stored sill below the floor or a stored height of 0 or less', () => {
  const frontWith = (window: BayFacetWindow) => {
    const facets = [{ window: SAMPLE_WINDOW }, { window }, { window: SAMPLE_WINDOW }]
    return facetOf(sampleBay({ facets }), FRONT)
  }

  it.each([-200, Infinity])('is refused the sill %d in place of -100', (sillHeight) => {
    const sunk = { ...SAMPLE_WINDOW, sillHeight: -100 }
    const front = frontWith(sunk)

    front.refuse({ ...sunk, sillHeight }, BAY_MESSAGES.sillBelowTheFloor)
    front.accept({ ...sunk, height: 1400 })
  })

  it.each([-50, Infinity])('is refused the height %d in place of 0', (height) => {
    const flat = { ...SAMPLE_WINDOW, height: 0 }
    const front = frontWith(flat)

    front.refuse({ ...flat, height }, BAY_MESSAGES.windowHeightNotPositive)
    front.accept({ ...flat, sillHeight: 500 })
  })

  it('takes a sill and a height that are still refused when new but nearer the rule', () => {
    const sunk = { ...SAMPLE_WINDOW, sillHeight: -100 }
    frontWith(sunk).accept({ ...sunk, sillHeight: -50 })

    const inverted = { ...SAMPLE_WINDOW, height: -50 }
    frontWith(inverted).accept({ ...inverted, height: 0 })
  })

  it('takes a sill of 0, level with the floor', () => {
    facetOf(sampleBay(), FRONT).accept({ ...SAMPLE_WINDOW, sillHeight: 0 })
  })
})

describe('a window that no longer fits a side of a box bay or a facet of a bow', () => {
  it('can be edited and narrowed on the side of a box bay that was made shallower', () => {
    // A side 600 mm deep has 300 mm between its jambs, and one 450 mm deep has 150 mm.
    const window = { ...SAMPLE_WINDOW, width: 300 }
    const bay = sampleBoxBay({ depth: 600 })
    const side = resized(facetOf(bay, START_SIDE), window, { depth: 450 })

    side.accept({ ...window, height: 1400 })
    side.accept({ ...window, width: 200 })
    side.refuse({ ...window, width: 250 }, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('can be edited on a facet of a bow whose count went from 3 to 6', () => {
    const window = { ...BOW_WINDOW, width: 600 }
    const bay = sampleBowBay({ segments: 3 })
    const facet = resized(facetOf(bay, FRONT), window, { segments: 6 })

    facet.accept({ ...window, height: 1200 })
    facet.refuse({ ...window, width: 610 }, BAY_MESSAGES.windowTooWideForTheFacet)
  })

  it('can be edited after a neighbor of another sash type widened their shared post', () => {
    // 447 mm is the widest casement window on the first facet of the sample bow. A double-hung
    // window on the next facet leaves it 422 mm.
    const widest = { ...BOW_WINDOW, width: 447 }
    const bay = sampleBowBay()
    const project = projectWithBays({ ground: [bay] })
    const dispatcher = bayDispatcher(project)
    const change = (facet: number, window: BayFacetWindow) =>
      dispatcher.dispatch(setBayFacetWindows(GROUND_FLOOR_ID, bay.id, [{ facet, window }]))
    change(0, widest)
    change(1, { ...BOW_WINDOW, type: 'double-hung-window' })
    expect(groundBays(project)?.[0]?.facets?.[1]?.window?.type).toBe('double-hung-window')

    change(0, { ...widest, height: 1200 })

    expect(groundBays(project)?.[0]?.facets?.[0]?.window).toEqual({ ...widest, height: 1200 })
  })

  it('takes a type that widens its own posts while it falls no further short of them', () => {
    // As above, the casement window of 447 mm no longer fits beside the double-hung one. With a
    // double-hung type of its own the first facet leaves 372 mm.
    const widest = { ...BOW_WINDOW, width: 447 }
    const hung = { ...widest, type: 'double-hung-window' }
    const neighbor = { ...BOW_WINDOW, type: 'double-hung-window' }
    const windows = [widest, neighbor, BOW_WINDOW, BOW_WINDOW, BOW_WINDOW]
    const bay = sampleBowBay({ facets: windows.map((window) => ({ window })) })
    const first = facetOf(bay, 0)

    first.refuse({ ...hung, width: 448 }, BAY_MESSAGES.windowTooWideForTheFacet)
    first.accept(hung)
  })
})
