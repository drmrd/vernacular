// @vitest-environment node
// Reads .building archives; node aligns Uint8Array realms with fflate.
import { describe, expect, it, vi } from 'vitest'
import { assetPathFor } from '../../storage/directory-asset-cache'
import type { InMemoryDirectory } from '../../storage/fs/in-memory-directory'
import { contentHashOf } from '../../storage/zip/zip-test-kit'
import { createTestPorts, rememberFolder } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import {
  SECOND_FILE_NAME,
  documentOfNewerVersionReferring,
  documentReferring,
} from '../handle/second-file-test-kit'
import { folderRecord, notJsonBytes } from '../projects/rebuild-test-kit'
import { BACKUP_PATH, SNAPSHOT_PATH, filesOfArchive } from './card-flows-test-kit'
import { exportProject } from './export-project'

const FOLDER_ID = 'in-a-folder'
const DOCUMENT_PATH = 'vernacular.json'
const PHOTO_PATH = 'photos/a.jpg'
const SCAN_PATH = 'scan.pdf'
const encoder = new TextEncoder()

/** A remembered folder with a document that does not open, its recovery files, and other files. */
async function folderThatDoesNotOpen(
  ports: TestPorts,
  document: Uint8Array = notJsonBytes(),
): Promise<InMemoryDirectory> {
  const directory = await rememberFolder(ports, FOLDER_ID, document)
  await ports.index.put(folderRecord(FOLDER_ID))
  for (const path of [BACKUP_PATH, SNAPSHOT_PATH, PHOTO_PATH, SCAN_PATH]) {
    await directory.writeFile(path, encoder.encode(path))
  }
  return directory
}

/** Makes every read of one file of the folder reject with the given message. */
function rejectReadOf(directory: InMemoryDirectory, failingPath: string, message: string): void {
  const read = directory.readFile.bind(directory)
  vi.spyOn(directory, 'readFile').mockImplementation((path) =>
    path === failingPath ? Promise.reject(new Error(message)) : read(path),
  )
}

/** The files of the rescue copy of the folder project, by path. */
async function rescueCopyOf(ports: TestPorts): Promise<ReadonlyMap<string, Uint8Array>> {
  const result = await exportProject(ports, undefined, { id: FOLDER_ID })
  if (!result.ok || result.kind !== 'unchecked-copy') {
    throw new Error(`Expected an unchecked copy: ${JSON.stringify(result)}`)
  }
  return filesOfArchive(result.bytes)
}

describe('the rescue copy of a project in a folder', () => {
  it('holds the document, the backup, and the snapshot, and reads no other file of the folder', async () => {
    const ports = createTestPorts()
    const directory = await folderThatDoesNotOpen(ports)
    const reads = vi.spyOn(directory, 'readFile')
    const listings = vi.spyOn(directory, 'list')

    const files = await rescueCopyOf(ports)

    expect([...files.keys()].sort()).toEqual([SNAPSHOT_PATH, BACKUP_PATH, DOCUMENT_PATH].sort())
    expect(reads).not.toHaveBeenCalledWith(PHOTO_PATH)
    expect(reads).not.toHaveBeenCalledWith(SCAN_PATH)
    expect(listings).not.toHaveBeenCalledWith('photos')
  })

  it('is made although another file of the folder cannot be read', async () => {
    const ports = createTestPorts()
    const directory = await folderThatDoesNotOpen(ports)
    rejectReadOf(directory, SCAN_PATH, 'The scan could not be read')

    const files = await rescueCopyOf(ports)

    expect(files.get(DOCUMENT_PATH)).toEqual(notJsonBytes())
  })

  it('is not made, and says why, when a backup of the project cannot be read', async () => {
    const ports = createTestPorts()
    const directory = await folderThatDoesNotOpen(ports)
    rejectReadOf(directory, BACKUP_PATH, 'The backup could not be read')

    const result = await exportProject(ports, undefined, { id: FOLDER_ID })

    expect(result).toEqual({
      ok: false,
      failure: { kind: 'export-failed', message: 'The backup could not be read' },
    })
  })

  it('holds a second document file', async () => {
    const ports = createTestPorts()
    const directory = await folderThatDoesNotOpen(ports)
    const second = documentReferring([])
    await directory.writeFile(SECOND_FILE_NAME, second)

    const files = await rescueCopyOf(ports)

    expect(files.get(SECOND_FILE_NAME)).toEqual(second)
  })

  it('holds an asset that the document names, from the asset pool of the folder', async () => {
    const ports = createTestPorts()
    const asset = encoder.encode('the bytes of an invented texture')
    const hash = await contentHashOf(asset)
    const directory = await folderThatDoesNotOpen(ports, documentOfNewerVersionReferring(hash))
    await directory.writeFile(assetPathFor(hash), asset)

    const files = await rescueCopyOf(ports)

    expect(files.get(assetPathFor(hash))).toEqual(asset)
  })
})
