import { describe, expect, it } from 'vitest'
import type { RuleName } from '../model/rejection'
import type { Project } from '../model/types'
import type { ProjectCommand } from './project-command-map'
import { rejectionOfOutcome } from './testing/outcome-of'
import { LENGTH_RULE_SITES, RULE_BREAKING_SAMPLES } from './testing/rule-breaking-samples'
import { projectDispatcher } from './testing/sample-results'
import { schemaFixture } from './testing/schema-fixture'

/** Dispatches the command that `sample` builds to a fresh fixture and checks that nothing was kept. */
function dispatchBreaking(sample: (project: Project) => ProjectCommand) {
  const project = schemaFixture()
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const outcome = dispatcher.dispatch(sample(project))

  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
  return rejectionOfOutcome(outcome)
}

describe('the command that breaks each rule', () => {
  it.each(RULE_BREAKING_SAMPLES)(
    'is rejected with the rule $rule and changes nothing',
    ({ rule, command }) => {
      const rejection = dispatchBreaking(command)

      expect(rejection.rule).toBe(rule)
      expect(rejection.message.length).toBeGreaterThan(0)
    },
  )
})

describe('every place a handler checks a length', () => {
  it.each(LENGTH_RULE_SITES)(
    'rejects $site with $rule and the label and value that it was given',
    ({ rule, label, valueMm, command }) => {
      const rejection = dispatchBreaking(command)

      expect(rejection.rule).toBe(rule)
      expect(rejection.detail).toEqual({ label, valueMm })
    },
  )
})

// A rule that a command can break has a sample. Two rules are refused by a handle and no command
// breaks them: session/closed (document-handle-refuse-edits) and session/transaction-ended
// (dispatcher-transaction-interrupted). No command breaks bay/bow-size either: the bay inspector
// refuses a typed length that no bow on the wall can have before it dispatches. No command refuses
// opening/head-below-wall-top or paint/readable-color, which only the project check reports.
type SampledRule =
  | (typeof RULE_BREAKING_SAMPLES)[number]['rule']
  | (typeof LENGTH_RULE_SITES)[number]['rule']
type RuleWithoutSample = Exclude<
  RuleName,
  | SampledRule
  | 'bay/bow-size'
  | 'opening/head-below-wall-top'
  | 'paint/readable-color'
  | 'session/closed'
  | 'session/transaction-ended'
>
type NoRuleLacksASample = [RuleWithoutSample] extends [never] ? true : RuleWithoutSample

describe('the rules that have a sample', () => {
  it('lacks none that a command can break, and holds no rule with no name', () => {
    const noRuleLacksASample: NoRuleLacksASample = true
    const names = [...RULE_BREAKING_SAMPLES, ...LENGTH_RULE_SITES].map(({ rule }) => String(rule))

    expect(noRuleLacksASample).toBe(true)
    expect(names).not.toContain('rule/unnamed')
    expect(new Set(names).size).toBeGreaterThan(1)
  })
})
