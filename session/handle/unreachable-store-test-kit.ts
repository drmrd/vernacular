import { renamed, soundProject } from '../../tests/storage/conformance/conformance-documents'
import type { ProjectRecord } from '../../storage'
import { reconcileIndex } from '../projects/reconcile-index'
import { createTestPorts } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'

/**
 * Test support: a project in a store that does not answer at a later start. The later start is a
 * second set of ports over an empty directory, with the same index.
 */

export const UNREACHED_ID = 'house-a'
export const UNREACHED_NAME = 'House A'

/** How an open or a delete of a project whose store did not answer fails. */
export const UNREACHED_FAILURE = {
  kind: 'storage-unavailable',
  message: 'The storage that holds this project did not answer. Reload the page to try again.',
} as const

const LAST_USE = '2026-11-02T10:00:00.000Z'

export interface UnreachableStore {
  /** The ports of the start that stored the project. */
  readonly first: TestPorts
  /** The ports of a start whose store of the project does not answer. */
  readonly silent: TestPorts
  /** The record of the project as the first start left it. */
  readonly record: ProjectRecord
  /** The ports of a later start on which every store answers. */
  again(): TestPorts
}

/** Project `UNREACHED_ID`, stored with its record, then a start that cannot reach its store. */
export async function unreachableStore(): Promise<UnreachableStore> {
  const first = createTestPorts({ durable: true })
  await first.workspace.save(UNREACHED_ID, renamed(soundProject(), UNREACHED_NAME))
  const [rebuilt] = await reconcileIndex(first)
  if (rebuilt === undefined) throw new Error('Expected a record of the stored project')
  const record: ProjectRecord = { ...rebuilt, lastUsedAt: LAST_USE }
  await first.index.put(record)
  const { index } = first
  return {
    first,
    silent: createTestPorts({ durable: true, mayMissProjects: true, index }),
    record,
    again: () => createTestPorts({ durable: true, root: first.root, index }),
  }
}
