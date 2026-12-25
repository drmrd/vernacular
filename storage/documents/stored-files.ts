import type { DirectoryPort } from '../fs/directory-port'
import { PROJECT_FILE, secondDocumentFileVersion } from '../project-files/project-file-name'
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

/** Whether the path relative to the project directory is that of a main or second document file. */
export function isDocumentPath(path: string): boolean {
  return path === PROJECT_FILE || secondDocumentFileVersion(path) !== undefined
}

/**
 * The project's own files, keyed by their path relative to its directory: the document files, the
 * backups, and the recovery snapshots. It opens nothing else, because the directory of a folder
 * project is the folder that the user chose and can hold any other files.
 */
export async function listProjectFiles(
  directory: DirectoryPort,
): Promise<ReadonlyMap<string, Uint8Array>> {
  const found = new Map<string, Uint8Array>()
  for (const name of await directory.list('')) {
    if (isDocumentPath(name) || SIDECAR_DIRECTORIES.includes(name)) {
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
