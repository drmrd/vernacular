import { describe, expect, it } from 'vitest'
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
