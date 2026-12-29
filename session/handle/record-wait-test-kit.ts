import { internalsOf } from './handle-internals'
import type { DocumentHandle } from './handle-types'

/** Test support: tells a test when a handle starts its wait for the record writes. */

/**
 * Resolves once `handle` starts to wait for its record writes, which a close and a hand-over do
 * right after the handle ends. The time limit of that wait starts in the same turn. A test with a
 * fake clock waits with it before it moves the clock, because the work before the end of a handle
 * can take more than turns of the microtask queue, such as the digest in the name of a backup.
 * Call it before the close or the flow that ends the handle.
 */
export function untilRecordWaitStarts(handle: DocumentHandle): Promise<void> {
  const { records } = internalsOf(handle)
  const realSettled = records.settled.bind(records)
  return new Promise((resolve) => {
    records.settled = () => {
      const settled = realSettled()
      resolve()
      return settled
    }
  })
}
