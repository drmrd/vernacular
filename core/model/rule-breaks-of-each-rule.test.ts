import { describe, expect, it } from 'vitest'
import { FIXTURE_IDS } from '../commands/testing/extensions-fixture'
import { LENGTH_RULE_SITES, RULE_BREAKING_SAMPLES } from '../commands/testing/rule-breaking-samples'
import { checkCurrentSchema } from '../format/current-schema'
import { createDimension } from './factories'
import type { RuleName } from './rejection'
import { ruleBreaksOf } from './rule-breaks-of'
import { STORED_BAY_BREAKS } from './stored-bay-breaks-test-support'
import { groundFloorOf, itemOf, storedBreak, storedProject } from './stored-break-test-support'
import { STORED_OTHER_BREAKS } from './stored-other-breaks-test-support'
import { STORED_PAINT_BREAKS } from './stored-paint-breaks-test-support'
import { STORED_PORCH_BREAKS } from './stored-porch-breaks-test-support'
import { STORED_ROOF_BREAKS } from './stored-roof-breaks-test-support'
import type { Opening, Project } from './types'

const UNDER_A_MILLIMETER = 0.5
const BEYOND_A_HUNDRED_METERS_MM = 200_000

/** What makes the main opening of the fixture the one element at fault. */
const onMainOpening = (stones: Pick<Opening, 'sill' | 'lintel'>) => ({
  change: (project: Project) => {
    Object.assign(itemOf(groundFloorOf(project).openings, FIXTURE_IDS.mainOpening), stones)
  },
  elements: [{ kind: 'opening', id: FIXTURE_IDS.mainOpening }],
})

/** The sizes that the command for a sill and a lintel refuses and the schema lets through. */
const STONE_SIZE_BREAKS = [
  storedBreak(
    'length/positive',
    'a stone sill under a millimeter high',
    onMainOpening({ sill: { kind: 'stone', height: UNDER_A_MILLIMETER } }),
  ),
  storedBreak(
    'length/positive',
    'a stone lintel that stands 200 m out',
    onMainOpening({ lintel: { kind: 'stone', projection: BEYOND_A_HUNDRED_METERS_MM } }),
  ),
  storedBreak(
    'length/non-negative',
    'a stone lintel that runs 200 m past the jambs',
    onMainOpening({ lintel: { kind: 'stone', extension: BEYOND_A_HUNDRED_METERS_MM } }),
  ),
]

const STORED_BREAKS = [
  ...STORED_OTHER_BREAKS,
  ...STORED_ROOF_BREAKS,
  ...STORED_PORCH_BREAKS,
  ...STORED_BAY_BREAKS,
  ...STORED_PAINT_BREAKS,
  ...STONE_SIZE_BREAKS,
]

/** The rules that no stored project can break, each with the reason. */
const CANNOT_BE_STORED = new Map<RuleName, string>([
  ['element/translation-finite', 'judges the distance that a command moves elements'],
  ['floor/missing', 'judges the floor that a command names'],
  ['floor/no-floor-above', 'judges the floor whose story height a command sets'],
  ['wall/thickness-from-profile', 'judges the thickness that a command sets'],
  ['roof/none-given', 'judges the list of roofs that a command adds'],
  ['roof/not-on-floor', 'judges the roof that a command names'],
  ['roof/no-such-edge', 'judges the edge that a command names'],
  ['roof/edge-kinds-empty', 'judges the edge kinds that a command sets'],
  ['roof/edge-gutters-empty', 'judges the gutters that a command sets'],
  ['roof/break-height', 'the schema requires a break height above zero'],
  ['loop/finite-corners', 'the schema requires finite numbers'],
  ['porch/not-on-floor', 'judges the porch that a command names'],
  ['porch/no-such-steps', 'judges the steps that a command names'],
  ['porch/roof-gutters-empty', 'judges the gutters that a command sets'],
  ['porch/no-such-roof-side', 'judges the roof side that a command names'],
  ['porch/steps-id-taken', 'judges an added flight; a stored pair breaks porch/steps-unique-ids'],
  ['porch/steps-position', 'only a position that is no number breaks it, which the schema refuses'],
  [
    'porch/steps-in-the-way',
    'judges the steps that a command places or changes; a stored project opens as it is',
  ],
  ['bay/not-on-floor', 'judges the bay that a command names'],
  ['bay/no-such-facet', 'judges the facet that a command names'],
  ['bay/facet-named-once', 'judges the facets that a command lists'],
  ['opening/not-on-floor', 'judges the opening that a command names'],
  ['session/closed', 'judges the session, not the project'],
  ['session/transaction-ended', 'judges the session, not the project'],
])

describe('the rules that a stored project breaks, rule by rule', () => {
  it.each(STORED_BREAKS)('are one $rule break for $what', ({ rule, change, elements }) => {
    const project = storedProject(change)
    expect(checkCurrentSchema(project, 'strict')).toEqual([])

    expect(ruleBreaksOf(project)).toEqual([
      { rule, message: expect.stringMatching(/\S/), elements },
    ])
  })

  it('account for every rule that the command handlers know', () => {
    const known = [...RULE_BREAKING_SAMPLES, ...LENGTH_RULE_SITES].map((sample) => sample.rule)
    const reported = new Set<RuleName>(STORED_BREAKS.map((stored) => stored.rule))
    const excused = [...CANNOT_BE_STORED.keys()]

    expect(known.filter((rule) => !reported.has(rule) && !excused.includes(rule))).toEqual([])
    expect(excused.filter((rule) => reported.has(rule))).toEqual([])
  })

  it('include the others when a stored chimney stands on a floor that the project lacks', () => {
    const project = storedProject((stored) => {
      const [chimney] = stored.chimneys ?? []
      if (chimney !== undefined) chimney.baseFloorId = 'floor-nobody'
      const point = { x: -5000, y: -5000 }
      const dimension = createDimension({ id: 'dimension-added', start: point, end: point })
      groundFloorOf(stored).dimensions.push(dimension)
    })

    expect(ruleBreaksOf(project)).toContainEqual(
      expect.objectContaining({ rule: 'dimension/minimum-length' }),
    )
  })
})
