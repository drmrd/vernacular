import type { Rejection } from '../model/rejection'
import { RuleError } from '../model/require-rule'
import { InvalidLengthError } from '../units/length-bounds'

/** The rejection that a thrown error stands for, or null for an error that is a fault. */
export function rejectionOf(error: unknown): Rejection | null {
  if (error instanceof RuleError) return error.rejection
  if (error instanceof InvalidLengthError) {
    const { rule, message, label, valueMm } = error
    return { rule, message, detail: { label, valueMm } }
  }
  return null
}
