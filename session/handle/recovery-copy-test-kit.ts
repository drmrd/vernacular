import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { PROJECT_ID, openProject } from './handle-refused-snapshots-test-kit'
import { createTestPorts, placeDocument, rename } from './handle-test-kit'
import type { DocumentHandle, SaveStatus } from './handle-types'

/** Test support: a stored project, and what the listeners of its handle hear of its recovery copy. */

/** Durable ports with the stored project `a`. */
export async function storedPorts() {
  const ports = createTestPorts({ durable: true })
  await placeDocument(ports, PROJECT_ID, currentBytes())
  return ports
}

/** Durable ports with the stored project `a`, and a handle on it. */
export async function openStored() {
  const ports = await storedPorts()
  const handle = await openProject(ports)
  return { ports, handle }
}

/** Renames the project and saves it; gives the outcome of the save. */
export function renameAndSave(handle: DocumentHandle, name: string) {
  rename(handle, name)
  return handle.save()
}

/** What the handle answered at one call of a listener. */
export interface Heard {
  readonly status: SaveStatus
  readonly missing: boolean
}

/** What the handle answered at each call of a listener, from now on. */
export function heardFrom(handle: DocumentHandle): Heard[] {
  const heard: Heard[] = []
  handle.subscribe(() =>
    heard.push({ status: handle.saveStatus(), missing: handle.recoveryCopyMissing() }),
  )
  return heard
}
