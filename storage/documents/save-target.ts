import { encodeDocument } from '../../core'
import type { CodecOptions, DecodeFailure, EncodedDocument, Project } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { PROJECT_FILE, secondDocumentFileName } from '../project-files/project-file-name'

/** The second file a save wrote because the main file is newer than this build. */
export interface SecondFileWritten {
  readonly name: string
  readonly newerVersion: number
}

/** The file a save writes, the bytes it grafts onto, and the encoding of the project for it. */
export interface SaveTarget {
  readonly fileName: string
  readonly previous: Uint8Array | undefined
  readonly encoded: EncodedDocument
  /** Set when the main file is newer than this build, so the save goes to the second file. */
  readonly secondFile?: SecondFileWritten
}

/**
 * The file a save writes, from why the main file did not decode: the main file, or the build's own
 * second file when a newer build wrote the main file.
 */
export function fileNameToWrite(mainFailure: DecodeFailure | undefined): string {
  return mainFailure?.kind === 'newer-version'
    ? secondDocumentFileName(mainFailure.buildVersion)
    : PROJECT_FILE
}

/**
 * Encodes the project for a save and says which file to write. The main file, unless it was
 * written by a newer build: then the build's own second file, grafted onto that file's bytes.
 */
export async function encodeForSave(
  directory: DirectoryPort,
  project: Project,
  options?: CodecOptions,
): Promise<SaveTarget> {
  const stored = await directory.readFile(PROJECT_FILE)
  // An interrupted first save leaves an empty file, which has nothing to graft onto or to keep.
  const previous = stored?.length === 0 ? undefined : stored
  const encoded = encodeDocument(project, previous, options)
  const dropped = encoded.graftDropped
  const fileName = fileNameToWrite(dropped)
  if (dropped?.kind !== 'newer-version') {
    return { fileName, previous, encoded }
  }
  const secondPrevious = await directory.readFile(fileName)
  return {
    fileName,
    previous: secondPrevious,
    encoded: encodeDocument(project, secondPrevious, options),
    secondFile: { name: fileName, newerVersion: dropped.version },
  }
}
