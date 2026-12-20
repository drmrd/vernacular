import type { DispatchOutcome, Rejection } from '../../core'

/** The outcome of a dispatch that a rule refused, as a fake session or field handler returns it. */
export function rejectedOutcome(rejection: Rejection): DispatchOutcome {
  return { status: 'rejected', rejection }
}

/** The outcome of a dispatch that applied and changed nothing the test looks at. */
export const SETTLED_OUTCOME: DispatchOutcome = { status: 'unchanged' }

/** The outcome of a dispatch that applied and changed something, as a fake session returns it. */
export const APPLIED_OUTCOME: DispatchOutcome = {
  status: 'applied',
  changes: {
    created: [],
    changed: [],
    removed: [],
    floors: { created: [], changed: [], removed: [] },
    parts: [],
  },
}

/** The sentence the editor gives when a command fails for a reason that is no rule. */
export const FAULT_SENTENCE = 'That change could not be applied. Your entry was not saved.'
