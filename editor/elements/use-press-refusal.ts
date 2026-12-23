import { useState } from 'react'
import type { ProjectCommand } from '../../core'
import { commitRefusal, rejectionMessage, type CommitOutcome } from '../plan/rejection-message'
import type { ElementInspectorProps } from './element-editor'

export interface PressOptions {
  onApplied?: (() => void) | undefined
  /** Names the field that the press commits, for a refusal that ends with the entry of that field. */
  entry?: string
}

export interface PressRefusal {
  refusal: string | null
  /** Sends the command through `apply`, the live edit of a field, or else dispatches it. */
  commit: (command: ProjectCommand, apply?: ElementInspectorProps['dispatch']) => CommitOutcome
  press: (command: ProjectCommand, options?: PressOptions) => void
  /** Ends a refusal of the named entry, for a press that drops the entry and dispatches nothing. */
  dismissRefusal: (entry: string) => void
}

interface RefusedPress {
  message: string
  entry: string | undefined
  records: readonly object[]
}

function sameRecords(before: readonly object[], after: readonly object[]): boolean {
  return before.length === after.length && before.every((record, index) => record === after[index])
}

/**
 * A commit hands its outcome back to its field. A press keeps the rule's sentence instead, for the
 * records it was refused on: any change of one of them, undo and redo included, ends it.
 */
export function usePressRefusal(
  dispatch: ElementInspectorProps['dispatch'],
  records: readonly object[],
): PressRefusal {
  const [refused, setRefused] = useState<RefusedPress | null>(null)
  const stands = refused !== null && sameRecords(refused.records, records)
  if (refused !== null && !stands) setRefused(null)
  const commit: PressRefusal['commit'] = (command, apply = dispatch) => {
    const outcome = apply(command)
    if (rejectionMessage(outcome) === null) setRefused(null)
    return outcome
  }
  const press = (command: ProjectCommand, { onApplied, entry }: PressOptions = {}) => {
    const message = commitRefusal(() => commit(command))
    if (message === null) onApplied?.()
    else setRefused({ message, entry, records })
  }
  const dismissRefusal = (entry: string) => {
    if (refused?.entry === entry) setRefused(null)
  }
  return { refusal: stands ? refused.message : null, commit, press, dismissRefusal }
}
