import { describe, expect, it } from 'vitest'
import type { RuleName } from '../model/rejection'
import { rejectionOfOutcome } from './testing/outcome-of'
import type { RuleBreakingSample } from './testing/rule-breaking-entry'
import { RULE_BREAKING_SAMPLES } from './testing/rule-breaking-samples'
import { projectDispatcher } from './testing/sample-results'
import { schemaFixture } from './testing/schema-fixture'

/** The rules whose sentence may name an id, each with why no control can bring the sentence up. */
const RULES_NO_CONTROL_CAN_BREAK: ReadonlyMap<RuleName, string> = new Map<RuleName, string>([
  ['roof/id-taken', 'a control makes a new id for each roof'],
  ['roof/not-on-floor', 'a control acts on a roof that is on the floor'],
  ['roof/no-such-edge', 'a control names only the edges of the selected roof'],
  ['porch/id-taken', 'a control makes a new id for each porch'],
  ['porch/not-on-floor', 'a control acts on a porch that is on the floor'],
  ['porch/steps-id-taken', 'a control makes a new id for each flight of steps'],
  ['porch/no-such-steps', 'a control acts on a flight that the porch has'],
  ['porch/no-such-roof-side', 'a control names only the roof sides of the selected porch'],
  ['bay/id-taken', 'a control makes a new id for each bay'],
  ['bay/not-on-floor', 'a control acts on a bay that is on the floor'],
  ['bay/no-such-facet', 'a control names only the facets of the selected bay'],
  ['floor/missing', 'a control acts on a floor of the project'],
  ['opening/not-on-floor', 'a control acts on an opening that is on the floor'],
])

const WORD_BREAKS = /[^\w-]+/
/** An id of one letter cannot be told from a word of English, such as "a". */
const SHORTEST_ID_TO_LOOK_FOR = 2

/** The strings under the keys `id` and `*Id`, at any depth of `value`. */
function idsIn(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return []
  return Object.entries(value).flatMap(([key, entry]) => {
    const isId = (key === 'id' || key.endsWith('Id')) && typeof entry === 'string'
    return isId ? [entry] : idsIn(entry)
  })
}

/** The sentence that refuses the command of `sample`, and the ids that it could have named. */
function refusalOf(sample: RuleBreakingSample) {
  const project = schemaFixture()
  const command = sample(project)
  const ids = new Set(
    [...idsIn(project), ...idsIn(command.params)].filter(
      (id) => id.length >= SHORTEST_ID_TO_LOOK_FOR,
    ),
  )
  const { message } = rejectionOfOutcome(projectDispatcher(project).dispatch(command))
  return { message, ids }
}

const SAMPLES_A_CONTROL_CAN_BRING_UP = RULE_BREAKING_SAMPLES.filter(
  ({ rule }) => !RULES_NO_CONTROL_CAN_BREAK.has(rule),
)

describe('a refusal sentence that a control can bring up', () => {
  it.each(SAMPLES_A_CONTROL_CAN_BRING_UP)('holds no internal id for $rule', ({ command }) => {
    const { message, ids } = refusalOf(command)

    expect(message.split(WORD_BREAKS).filter((word) => ids.has(word))).toEqual([])
  })

  it('exempts no rule that has no sample', () => {
    const sampled = new Set<string>(RULE_BREAKING_SAMPLES.map(({ rule }) => rule))

    expect([...RULES_NO_CONTROL_CAN_BREAK.keys()].filter((rule) => !sampled.has(rule))).toEqual([])
  })

  it.each<[RuleName, string]>([
    [
      'porch/roof-cover',
      'The porch has an edge with no roof body: the outline is too thin there to give a roof',
    ],
    ['porch/supported-extent', 'The porch leaves the supported extent of 1000000 mm'],
    ['roof/has-face', 'The roof has no face: its outline is too thin to give a roof face'],
    ['roof/supported-extent', 'The roof leaves the supported extent of 1000000 mm'],
    ['porch/steps-width', 'The width of the steps must be above 0'],
    ['porch/steps-tread-depth', 'The tread depth of the steps must be above 0'],
    ['porch/steps-position', 'The position of the steps must be finite'],
    ['porch/steps-open-edge', 'The steps must stand on an open edge, not an attached edge'],
    ['porch/steps-within-edge', 'The steps must lie within their edge of the porch'],
  ])('words the refusal of %s without naming what it refuses by id', (rule, sentence) => {
    const messages = RULE_BREAKING_SAMPLES.filter((sample) => sample.rule === rule).map(
      (sample) => refusalOf(sample.command).message,
    )

    expect(messages).toEqual([sentence])
  })
})
