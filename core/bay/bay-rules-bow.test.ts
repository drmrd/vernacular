import { describe, expect, it } from 'vitest'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  groundBays,
  projectWithBays,
} from '../commands/handlers/bay-commands-test-support'
import { setBay, setBayType } from '../commands/handlers/bay-commands'
import type { Bay, BayFacet } from '../model/bay'
import { BAY_MESSAGES } from './bay-messages'
import { checkBaySize } from './bay-rules'
import { sampleBay, sampleBowBay, sampleBoxBay } from './bay-test-support'
import { convertedToBayType } from './convert-bay-type'

const WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 }, thickness: 150 }
const WIDTH_MM = 2400
// The sentences are pinned here, as the review of the sentences of the other rules pinned theirs.
const BOW_TOO_DEEP = 'A bow window must be no deeper than half its width'
const SEGMENTS_OUT_OF_RANGE = 'A bow window must have 3 to 9 facets'

function refusal(overrides: Partial<Bay>): string | undefined {
  return checkBaySize(sampleBowBay(overrides), WALL)
}

describe('the size rules of a bow', () => {
  it('accept the sample bow of five facets', () => {
    expect(refusal({})).toBeUndefined()
  })

  it('accept a depth of half the width and refuse a depth over it with the message of the bow', () => {
    expect(refusal({ width: WIDTH_MM, depth: WIDTH_MM / 2 })).toBeUndefined()

    const tooDeep = refusal({ width: WIDTH_MM, depth: WIDTH_MM / 2 + 1 })

    expect(tooDeep).toBe(BOW_TOO_DEEP)
    expect(Object.values(BAY_MESSAGES)).toContain(BOW_TOO_DEEP)
  })

  it.each([3, 9])(
    'accept %i facets, whose sides need no angle and no front of 300 mm',
    (segments) => {
      expect(refusal({ segments })).toBeUndefined()
    },
  )

  it.each([2, 10])('refuse %i facets with the message of the bow', (segments) => {
    expect(refusal({ segments })).toBe(SEGMENTS_OUT_OF_RANGE)
    expect(Object.values(BAY_MESSAGES)).toContain(SEGMENTS_OUT_OF_RANGE)
  })

  it('refuse a bow with no count of facets', () => {
    const { segments, ...withoutCount } = sampleBowBay()
    void segments

    expect(checkBaySize(withoutCount, WALL)).toBe(SEGMENTS_OUT_OF_RANGE)
  })

  it('keep the message of a count that is in range but not whole', () => {
    expect(refusal({ segments: 4.5 })).toBe(BAY_MESSAGES.segmentsNotWhole)
  })

  it('ignore the count of a canted bay and of a box bay', () => {
    expect(checkBaySize(sampleBay({ segments: 2 }), WALL)).toBeUndefined()
    expect(checkBaySize(sampleBoxBay({ segments: 12 }), WALL)).toBeUndefined()
  })
})

const DEFAULT_WINDOW = { type: 'casement-window', height: 1200, sillHeight: 700 }
const GLAZING = { ...DEFAULT_WINDOW, jamb: 100 }
const CUSTOM_WINDOW = { type: 'picture-window', width: 500, height: 900, sillHeight: 900 }

function facetsWithDefaultWindow(count: number): BayFacet[] {
  return Array.from({ length: count }, () => ({ window: { ...DEFAULT_WINDOW } }))
}

describe('converting a bay to a bow', () => {
  it.each([
    {
      from: 'canted bay',
      bay: sampleBay({ glazing: GLAZING, facets: [{}, { window: CUSTOM_WINDOW }, {}] }),
    },
    {
      from: 'box bay',
      bay: sampleBoxBay({ glazing: GLAZING, facets: [{ window: CUSTOM_WINDOW }, {}, {}] }),
    },
  ])('takes a $from to the default count and gives every facet the default window', ({ bay }) => {
    const bow = convertedToBayType(bay, 'bow-window')

    expect(bow.type).toBe('bow-window')
    expect(bow.segments).toBe(5)
    expect(bow.facets).toEqual(facetsWithDefaultWindow(5))
    expect('sideAngle' in bow).toBe(false)
    expect('endSideAngle' in bow).toBe(false)
  })

  it('keeps the host, the place, the side, the size, and the default window', () => {
    const canted = sampleBay({ side: 'negative', position: 4400, glazing: GLAZING })

    expect(convertedToBayType(canted, 'bow-window')).toMatchObject({
      id: 'bay-1',
      hostWallId: canted.hostWallId,
      position: 4400,
      side: 'negative',
      width: canted.width,
      depth: canted.depth,
      glazing: GLAZING,
    })
  })

  it('is one undo step when the command is dispatched', () => {
    const project = projectWithBays({ ground: [sampleBay({ glazing: GLAZING })] })
    const before = structuredClone(project)
    const dispatcher = bayDispatcher(project)

    dispatcher.dispatch(setBayType(GROUND_FLOOR_ID, 'bay-1', 'bow-window'))

    expect(groundBays(project)?.[0]).toMatchObject({ type: 'bow-window', segments: 5 })
    dispatcher.undo()
    expect(project).toEqual(before)
  })
})

describe('converting a bow to another form', () => {
  it.each([
    { to: 'canted-bay', facets: 3, angle: { sideAngle: 45 } },
    { to: 'box-bay', facets: 3, angle: {} },
  ])(
    'takes it to a $to with 3 facets that each hold the default window',
    ({ to, facets, angle }) => {
      const bow = sampleBowBay({
        glazing: GLAZING,
        facets: [{ window: CUSTOM_WINDOW }, {}, { window: CUSTOM_WINDOW }, {}, {}],
      })

      const converted = convertedToBayType(bow, to)

      expect(converted).toMatchObject({ type: to, ...angle })
      expect('segments' in converted).toBe(false)
      expect(converted.facets).toEqual(facetsWithDefaultWindow(facets))
    },
  )
})

describe('a change of the facet count of a bow', () => {
  const FACETS: BayFacet[] = [
    { window: { ...CUSTOM_WINDOW } },
    {},
    { window: { ...DEFAULT_WINDOW, width: 300, offset: 20 } },
    { window: { ...DEFAULT_WINDOW } },
    {},
  ]

  function changeCount(segments: number): Bay | undefined {
    const bow = sampleBowBay({ glazing: GLAZING, facets: structuredClone(FACETS) })
    const project = projectWithBays({ ground: [bow] })
    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { segments }))
    return groundBays(project)?.[0]
  }

  it('keeps the windows by facet number and gives the new facets the default window', () => {
    const changed = changeCount(7)

    expect(changed?.segments).toBe(7)
    expect(changed?.facets).toEqual([...FACETS, ...facetsWithDefaultWindow(2)])
  })

  it('keeps the windows of the facets that remain when the count falls', () => {
    const changed = changeCount(3)

    expect(changed?.segments).toBe(3)
    expect(changed?.facets).toEqual(FACETS.slice(0, 3))
  })
})
