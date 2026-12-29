import { decodeDocument } from '../../core'
import type { CodecOptions } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { PROJECT_FILE } from '../project-files/project-file-name'
import { storedVersionOf, writeBackup } from './document-backups'
import { fileNameToWrite } from './save-target'

/** The bytes of the file that a save writes to; undefined when that file does not exist. */
async function readFileToReplace(
  directory: DirectoryPort,
  options?: CodecOptions,
): Promise<Uint8Array | undefined> {
  const main = await directory.readFile(PROJECT_FILE)
  if (main === undefined) {
    return undefined
  }
  const decoded = decodeDocument(main, options)
  const fileName = fileNameToWrite(decoded.ok ? undefined : decoded.failure)
  return fileName === PROJECT_FILE ? main : directory.readFile(fileName)
}

/**
 * Copies the file that a save writes to into the backups, byte for byte. Does nothing when there
 * is no such file, when it is empty, or when the same bytes are kept already.
 */
export async function keepFileToReplace(
  directory: DirectoryPort,
  options?: CodecOptions,
): Promise<void> {
  const bytes = await readFileToReplace(directory, options)
  if (!bytes?.length) {
    return
  }
  const version = storedVersionOf(decodeDocument(bytes, options))
  await writeBackup(directory, 'replaced-by-restore', { version, bytes })
}
