import type { DirectoryPort } from '../fs/directory-port'
import { isDocumentPath } from '../project-files/project-file-name'
import { SIDECAR_DIRECTORIES } from '../zip/sidecar-paths'

async function collect(
  directory: DirectoryPort,
  path: string,
  found: Map<string, Uint8Array>,
): Promise<void> {
  const bytes = path === '' ? undefined : await directory.readFile(path)
  if (bytes !== undefined) {
    found.set(path, bytes)
    return
  }
  for (const name of await directory.list(path)) {
    await collect(directory, path === '' ? name : `${path}/${name}`, found)
  }
}

/** Which of the project's own files to read. */
export interface StoredFilesChoice {
  /** Leaves the document files unopened, so only the backups and the snapshots are read. */
  readonly withoutDocumentFiles?: boolean
}

/**
 * The project's own files, keyed by their path relative to its directory: the document files, the
 * backups, and the recovery snapshots. It opens nothing else, because the directory of a folder
 * project is the folder that the user chose and can hold any other files.
 */
export async function listProjectFiles(
  directory: DirectoryPort,
  { withoutDocumentFiles }: StoredFilesChoice = {},
): Promise<ReadonlyMap<string, Uint8Array>> {
  const found = new Map<string, Uint8Array>()
  for (const name of await directory.list('')) {
    const isWantedDocument = !withoutDocumentFiles && isDocumentPath(name)
    if (isWantedDocument || SIDECAR_DIRECTORIES.includes(name)) {
      await collect(directory, name, found)
    }
  }
  return found
}

/** Every file under the directory, keyed by its path relative to it. */
export async function listEveryFile(
  directory: DirectoryPort,
): Promise<ReadonlyMap<string, Uint8Array>> {
  const found = new Map<string, Uint8Array>()
  await collect(directory, '', found)
  return found
}
