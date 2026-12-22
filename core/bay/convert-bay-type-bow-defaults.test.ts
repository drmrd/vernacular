import { describe, expect, it } from 'vitest'
import { BAY_MESSAGES } from './bay-messages'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  projectWithBays,
  refusalOf,
} from '../commands/handlers/bay-commands-test-support'
import { setBayType } from '../commands/handlers/bay-commands'
import type { Bay } from '../model/bay'
import { sampleBay, sampleBowBay, sampleBoxBay } from './bay-test-support'
import { convertedToBayType } from './convert-bay-type'

const BOW_TOO_DEEP = 'A bow window must be no deeper than half its width'
const BOW_DEFAULT_WINDOW = { type: 'casement-window', height: 1350, sillHeight: 750 }
const CANTED_DEFAULT_WINDOW = { type: 'double-hung-window', height: 1500, sillHeight: 600 }

function withoutGlazing(bay: Bay): Bay {
  const { glazing, ...rest } = bay
  void glazing
  return rest
}

describe('converting a bay that has no default window', () => {
  it.each([
    { from: 'canted bay', bay: withoutGlazing(sampleBay()) },
    { from: 'box bay', bay: withoutGlazing(sampleBoxBay()) },
  ])(
    'takes a $from to a bow whose facets hold the default window of the bow, and stores no default window',
    ({ bay }) => {
      const bow = convertedToBayType(bay, 'bow-window')

      expect(bow.facets).toEqual(Array.from({ length: 5 }, () => ({ window: BOW_DEFAULT_WINDOW })))
      expect('glazing' in bow).toBe(false)
    },
  )

  it('takes a bow to a canted bay whose facets hold the default window of the canted bay', () => {
    const canted = convertedToBayType(withoutGlazing(sampleBowBay()), 'canted-bay')

    expect(canted.facets).toEqual(
      Array.from({ length: 3 }, () => ({ window: CANTED_DEFAULT_WINDOW })),
    )
    expect('glazing' in canted).toBe(false)
  })
})

describe('converting a bay that is too deep to be a bow', () => {
  it('is refused with the message of the bow and leaves the bay as it was', () => {
    const box = sampleBoxBay({ width: 1800, depth: 1000 })
    const project = projectWithBays({ ground: [box] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      bayDispatcher(project),
      setBayType(GROUND_FLOOR_ID, 'bay-1', 'bow-window'),
    )

    expectMessage(rejection, BOW_TOO_DEEP)
    expect(Object.values(BAY_MESSAGES)).toContain(BOW_TOO_DEEP)
    expect(project).toEqual(before)
  })
})
