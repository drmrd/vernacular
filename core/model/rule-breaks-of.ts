import type { ElementRef } from '../elements/element-ref'
import { openingOverlapRejection } from './opening-overlap'
import type { RuleName } from './rejection'
import type { Opening, Project } from './types'

/** A rule that a stored project breaks, and the elements that break it. */
export interface RuleBreak {
  readonly rule: RuleName
  /** The sentence that a refused command would show for the rule. */
  readonly message: string
  readonly elements: readonly ElementRef[]
}

function overlapBreaks(one: Opening, other: Opening): RuleBreak[] {
  const rejection = openingOverlapRejection(one, [other], [])
  if (rejection === null) return []
  const elements = [one, other].map(({ id }) => ({ kind: 'opening', id }))
  return [{ rule: rejection.rule, message: rejection.message, elements }]
}

/** What in the stored project breaks which rule. It changes nothing. */
export function ruleBreaksOf(project: Project): readonly RuleBreak[] {
  return project.floors.flatMap(({ openings }) =>
    openings.flatMap((one, index) =>
      openings.slice(index + 1).flatMap((other) => overlapBreaks(one, other)),
    ),
  )
}
