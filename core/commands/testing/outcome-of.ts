import type { Rejection } from '../../model/rejection'
import type { DispatchOutcome } from '../dispatch-outcome'

/** The rejection of an outcome that was rejected. Fails the test for any other outcome. */
export function rejectionOfOutcome(outcome: DispatchOutcome): Rejection {
  if (outcome.status !== 'rejected') {
    throw new Error(`expected a rejected outcome, got ${outcome.status}`)
  }
  return outcome.rejection
}
