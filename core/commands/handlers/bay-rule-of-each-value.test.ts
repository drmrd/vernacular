import { describe, expect, it } from 'vitest'
import {
  SAMPLE_GLAZING,
  SAMPLE_WINDOW,
  sampleBowBay,
  sampleBoxBay,
} from '../../bay/bay-test-support'
import type { Bay, BayFacetWindow } from '../../model/bay'
import type { RuleName } from '../../model/rejection'
import { addBay, setBay, setBayFacetWindows } from './bay-commands'
import {
  GROUND_FLOOR_ID,
  bayDispatcher,
  projectWithBays,
  refusalOf,
} from './bay-commands-test-support'

const FRONT = 1

interface BrokenBayValue {
  readonly label: string
  readonly base: Bay
  readonly values: Partial<Bay>
  readonly rule: RuleName
}

/** One value of a bay gone wrong, with the rule that only that value breaks. */
const BROKEN_BAY_VALUES: BrokenBayValue[] = [
  {
    label: 'a width under the least',
    base: sampleBoxBay({ facets: [] }),
    values: { width: 100 },
    rule: 'bay/width',
  },
  {
    label: 'a depth under the least',
    base: sampleBoxBay({ facets: [] }),
    values: { depth: 100 },
    rule: 'bay/depth',
  },
  {
    label: 'an end depth under the least',
    base: sampleBoxBay({ facets: [] }),
    values: { endDepth: 100 },
    rule: 'bay/depth',
  },
  {
    label: 'a front skewed past the limit',
    base: sampleBoxBay({ facets: [] }),
    values: { endDepth: 1700 },
    rule: 'bay/front',
  },
  {
    label: 'a front corner too flat',
    base: sampleBoxBay({
      type: 'canted-bay',
      width: 2400,
      sideAngle: 20,
      depth: 300,
      facets: [],
    }),
    values: { endDepth: 400 },
    rule: 'bay/front',
  },
  {
    label: 'a side angle under the least',
    base: sampleBoxBay({ type: 'canted-bay', sideAngle: 45, depth: 600, facets: [] }),
    values: { sideAngle: 10 },
    rule: 'bay/side-angle',
  },
  {
    label: 'a canted bay with a front under the least',
    base: sampleBoxBay({ type: 'canted-bay', sideAngle: 45, depth: 600, facets: [] }),
    values: { depth: 800 },
    rule: 'bay/front',
  },
  {
    label: 'walls of no thickness',
    base: sampleBoxBay({ facets: [] }),
    values: { wallThickness: 0 },
    rule: 'bay/wall-thickness',
  },
  {
    label: 'a head at the floor',
    base: sampleBoxBay({ facets: [] }),
    values: { headHeight: 0 },
    rule: 'bay/head-height',
  },
  {
    label: 'a fraction of a facet',
    base: sampleBowBay({ facets: [] }),
    values: { segments: 4.5 },
    rule: 'bay/facet-count',
  },
  {
    label: 'a bow with too many facets',
    base: sampleBowBay({ facets: [] }),
    values: { segments: 12 },
    rule: 'bay/facet-count',
  },
  {
    label: 'a bow deeper than half its width',
    base: sampleBowBay({ facets: [] }),
    values: { depth: 1300 },
    rule: 'bay/bow-depth',
  },
  {
    label: 'a window height of the bay at the floor',
    base: sampleBoxBay({ facets: [] }),
    values: { glazing: { ...SAMPLE_GLAZING, height: 0 } },
    rule: 'bay/window-height',
  },
  {
    label: 'a sill of the bay below the floor',
    base: sampleBoxBay({ facets: [] }),
    values: { glazing: { ...SAMPLE_GLAZING, sillHeight: -1 } },
    rule: 'bay/window-sill',
  },
  {
    label: 'a jamb of the bay below zero',
    base: sampleBoxBay({ facets: [] }),
    values: { glazing: { ...SAMPLE_GLAZING, jamb: -1 } },
    rule: 'bay/window-jamb',
  },
]

describe('the rule that a bay command names for a value of the bay', () => {
  describe.each(BROKEN_BAY_VALUES)('$label', ({ base, values, rule }) => {
    it('is the rule of that value when a new bay has it', () => {
      const rejection = refusalOf(
        bayDispatcher(projectWithBays()),
        addBay(GROUND_FLOOR_ID, { ...base, ...values }),
      )

      expect(rejection.rule).toBe(rule)
    })

    it('is the rule of that value when a change gives a bay it', () => {
      const dispatcher = bayDispatcher(projectWithBays({ ground: [base] }))

      const rejection = refusalOf(dispatcher, setBay(GROUND_FLOOR_ID, base.id, values))

      expect(rejection.rule).toBe(rule)
    })
  })
})

interface BrokenWindowValue {
  readonly label: string
  readonly window: Partial<BayFacetWindow>
  readonly rule: RuleName
}

/** One value of a facet window gone wrong, with the rule that only that value breaks. */
const BROKEN_WINDOW_VALUES: BrokenWindowValue[] = [
  { label: 'a height at the floor', window: { height: 0 }, rule: 'bay/window-height' },
  { label: 'a sill below the floor', window: { sillHeight: -1 }, rule: 'bay/window-sill' },
  { label: 'a width under the smallest opening', window: { width: 49 }, rule: 'bay/window-width' },
  { label: 'a width past its facet', window: { width: 5000 }, rule: 'bay/window-width' },
  {
    label: 'an offset past its facet',
    window: { width: 300, offset: 5000 },
    rule: 'bay/window-on-facet',
  },
  {
    label: 'a type that projects from the wall',
    window: { type: 'garden-window' },
    rule: 'bay/window-projects',
  },
]

describe('the rule that a bay command names for a value of a facet window', () => {
  describe.each(BROKEN_WINDOW_VALUES)('$label', ({ window, rule }) => {
    const broken = { ...SAMPLE_WINDOW, ...window }

    it('is the rule of that value when a new bay has it', () => {
      const bay = sampleBoxBay({ facets: [{}, { window: broken }, {}] })

      const rejection = refusalOf(bayDispatcher(projectWithBays()), addBay(GROUND_FLOOR_ID, bay))

      expect(rejection.rule).toBe(rule)
    })

    it('is the rule of that value when a change gives a facet it', () => {
      const dispatcher = bayDispatcher(projectWithBays({ ground: [sampleBoxBay()] }))

      const rejection = refusalOf(
        dispatcher,
        setBayFacetWindows(GROUND_FLOOR_ID, 'bay-1', [{ facet: FRONT, window: broken }]),
      )

      expect(rejection.rule).toBe(rule)
    })
  })
})
