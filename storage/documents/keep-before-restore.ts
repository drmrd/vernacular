import { decodeDocument } from '../../core'
import type { CodecOptions } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { PROJECT_FILE } from '../project-files/project-file-name'
import { storedVersionOf, writeBackup } from './document-backups'
import type { StoredDocumentBytes } from './document-backups'
import { fileNameToWrite } from './save-target'

/** A copy of the stored project that was written before a restore replaces it. */
export interface WrittenCopy {
  /** Removes this copy and nothing else, for a restore that then replaced nothing. */
  remove(): Promise<void>
}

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
 * is no such file, when it is empty, or when the same bytes are kept already. Resolves with the
 * copy only when this call wrote it, so a copy that was there before cannot be removed through it.
 */
export async function keepFileThatSaveReplaces(
  directory: DirectoryPort,
  options?: CodecOptions,
): Promise<WrittenCopy | undefined> {
  const stored = await readFileThatSaveReplaces(directory, options)
  if (!stored?.bytes.length) {
    return undefined
  }
  const path = await writeBackup(directory, 'replaced-by-restore', stored)
  return path === undefined ? undefined : { remove: () => directory.removeFile(path) }
}
