import { InMemoryDirectory } from '../../storage'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { reconcileIndex } from '../projects/reconcile-index'
import { DOCUMENT_FILE, createTestPorts, placeDocument } from './handle-test-kit'
import type { TestPorts } from './handle-test-kit'

/** Test support: the files that a tab leaves when it ends during the first save of a project. */

export const INTERRUPTED_ID = 'interrupted'

/** The time of the recovery snapshot, in milliseconds. */
export const SNAPSHOT_TIME = Date.parse('2026-10-20T10:00:00.000Z')

/** When the first save created the plan file, after the snapshot. */
const PLAN_CREATED_AT = '2026-10-20T10:00:05.000Z'

/** When each later tab of a test runs. */
const LATER = '2026-10-21T09:00:00.000Z'

/** The snapshot, by its path inside the project. */
export const SNAPSHOT_PATH = `.house-autosave/snapshot-${SNAPSHOT_TIME}.json`

/** The empty plan file, by its path from the root of the workspace. */
export const PLAN_PATH = `${INTERRUPTED_ID}/${DOCUMENT_FILE}`

/** A tab of the same browser after `ports`: the same files and index, and no lock held. */
export function reloadOf(ports: Pick<TestPorts, 'root' | 'index'>): TestPorts {
  const { root, index } = ports
  return createTestPorts({ root, index, durable: true, now: () => new Date(LATER) })
}

/**
 * Ports of a new tab after an interrupted first save: a snapshot, an empty plan file, and the
 * record that a rebuild of the index made of them.
 */
export async function portsAfterAnInterruptedSave(): Promise<TestPorts> {
  const root = new InMemoryDirectory({ now: () => new Date(PLAN_CREATED_AT) })
  const ports = createTestPorts({ root, durable: true, now: () => new Date(PLAN_CREATED_AT) })
  await root.writeFile(`${INTERRUPTED_ID}/${SNAPSHOT_PATH}`, currentBytes())
  await placeDocument(ports, INTERRUPTED_ID, new Uint8Array())
  await reconcileIndex(ports)
  return reloadOf(ports)
}
