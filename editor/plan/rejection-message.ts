import type { DispatchOutcome } from '../../core'

/** What a field shows when a commit throws: a fault, not a rule, so the user cannot fix it. */
export const COMMIT_FAULT_MESSAGE = 'That change could not be applied. Your entry was not saved.'

/**
 * What a commit returns to its field: the outcome of the dispatch, or nothing when the field's
 * owner dispatched nothing.
 */
export type CommitOutcome = DispatchOutcome | void

/** The sentence of the rule that refused the commit, or null when no rule refused it. */
export function rejectionMessage(outcome: CommitOutcome): string | null {
  return outcome?.status === 'rejected' ? outcome.rejection.message : null
}

/** Runs the commit and gives what its field shows: the rule's sentence, the fault sentence, or null. */
export function commitRefusal(commit: () => CommitOutcome): string | null {
  try {
    return rejectionMessage(commit())
  } catch {
    return COMMIT_FAULT_MESSAGE
  }
}
