import type { RuleName } from '../../model/rejection'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'

/** A command that breaks one rule, built from the document it is dispatched to. */
export type RuleBreakingSample = (project: Project) => ProjectCommand

/** The rule that a command breaks. A name that RuleName does not list does not compile. */
export interface RuleBreakingEntry<Name extends RuleName = RuleName> {
  readonly rule: Name
  readonly command: RuleBreakingSample
}

/** A command that breaks the rule `rule`, with the rule kept as a literal type. */
export function entry<Name extends RuleName>(
  rule: Name,
  command: RuleBreakingSample,
): RuleBreakingEntry<Name> {
  return { rule, command }
}
