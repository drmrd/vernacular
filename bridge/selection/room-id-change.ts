import { isEmptyChangeSet, partChanged, type ChangeSet } from '../../core'

/**
 * Whether the change can give a room another id. Any element counts, so that a kind whose stored
 * record makes walls needs no edit here.
 */
export function canMoveARoom(changes: ChangeSet): boolean {
  return partChanged(changes, 'roomRecords') || !isEmptyChangeSet({ ...changes, parts: [] })
}
