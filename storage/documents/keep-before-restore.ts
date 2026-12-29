import { decodeDocument } from '../../core'
import type { CodecOptions } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { PROJECT_FILE } from '../project-files/project-file-name'
import { storedVersionOf, writeBackup } from './document-backups'
import type { StoredDocumentBytes } from './document-backups'
import { fileNameToWrite } from './save-target'

/**
 * The file that a save writes to, with the schema version it is stored at; undefined when that
 * file does not exist.
 */
async function readFileThatSaveReplaces(
  directory: DirectoryPort,
  options?: CodecOptions,
): Promise<StoredDocumentBytes | undefined> {
  const main = await directory.readFile(PROJECT_FILE)
  if (main === undefined) {
    return undefined
  }
  const decoded = decodeDocument(main, options)
  const fileName = fileNameToWrite(decoded.ok ? undefined : decoded.failure)
  if (fileName === PROJECT_FILE) {
    return { version: storedVersionOf(decoded), bytes: main }
  }
  const bytes = await directory.readFile(fileName)
  return bytes && { version: storedVersionOf(decodeDocument(bytes, options)), bytes }
}

/**
 * Copies the file that a save writes to into the backups, byte for byte. Does nothing when there
 * is no such file, when it is empty, or when the same bytes are kept already.
 */
export async function keepFileThatSaveReplaces(
  directory: DirectoryPort,
  options?: CodecOptions,
): Promise<void> {
  const stored = await readFileThatSaveReplaces(directory, options)
  if (!stored?.bytes.length) {
    return
  }
  await writeBackup(directory, 'replaced-by-restore', stored)
}
