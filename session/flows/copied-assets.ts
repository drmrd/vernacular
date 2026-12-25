import { storedContentHashes } from '../../core'
import { isSidecarPath } from '../../storage'
import type { SessionPorts } from '../ports'
import type { AssetUsers } from './asset-users'

/**
 * The bytes of every stored file of the project that counts as a copy. An empty file is no copy.
 */
async function copiesOf(
  ports: SessionPorts,
  id: string,
  countsAsCopy: (path: string) => boolean,
): Promise<Uint8Array[]> {
  const files = [...(await ports.workspace.storedFiles(id))]
  return files
    .filter(([path, bytes]) => bytes.length > 0 && countsAsCopy(path))
    .map(([, bytes]) => bytes)
}

async function readHashesInCopies(
  ports: SessionPorts,
  deletedId: string,
  users: AssetUsers,
): Promise<ReadonlySet<string> | undefined> {
  const withoutDocument = new Set(await ports.workspace.idsWithoutDocument())
  const otherIds = new Set([...users.keys(), ...withoutDocument])
  otherIds.delete(deletedId)
  const named = new Set<string>()
  for (const id of otherIds) {
    // Without a document, a second document file is a copy too, so every file counts.
    const countsAsCopy = withoutDocument.has(id) ? () => true : isSidecarPath
    for (const copy of await copiesOf(ports, id, countsAsCopy)) {
      const hashes = storedContentHashes(copy)
      if (hashes === undefined) {
        return undefined
      }
      hashes.forEach((hash) => named.add(hash))
    }
  }
  return named
}

/**
 * Every asset that a stored copy of a workspace project other than the deleted one names, or
 * undefined when a copy cannot be read or listed or is not a JSON object. Never rejects.
 */
export async function hashesInCopies(
  ports: SessionPorts,
  deletedId: string,
  users: AssetUsers,
): Promise<ReadonlySet<string> | undefined> {
  try {
    return await readHashesInCopies(ports, deletedId, users)
  } catch {
    return undefined
  }
}
