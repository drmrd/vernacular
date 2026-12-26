// @vitest-environment node
// Packs a .building archive; node aligns Uint8Array realms with fflate.
import { describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../../core'
import { assetPathFor } from '../directory-asset-cache'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { FolderFiles } from '../project-files/folder-files'
import { secondDocumentFileName } from '../project-files/project-file-name'
import { ZipBundleProjectStore } from '../zip/zip-bundle-project-store'
import { unzipFolder } from '../zip/zip-codec'
import { DocumentStore } from './document-store'

const ID = 'house'
const ASSET_PATH = assetPathFor('ab'.repeat(32))
const ASSET_BYTES = Uint8Array.of(7, 8, 9)

const OWN_PATHS = [
  '.house-autosave/session-start.json',
  '.house-backups/old.json',
  secondDocumentFileName(99),
  'vernacular.json',
].sort()

/** What else a folder that the user picked may hold, look-alike names in a subfolder included. */
const OTHER_PATHS = [
  ASSET_PATH,
  'photos/.house-backups/old.json',
  'photos/a.jpg',
  'photos/vernacular.json',
  'scan.pdf',
]

async function pickedFolder(): Promise<InMemoryDirectory> {
  const folder = new InMemoryDirectory()
  for (const path of [...OWN_PATHS, ...OTHER_PATHS]) {
    await folder.writeFile(path, new TextEncoder().encode(path))
  }
  return folder
}

function storeOfFolder(folder: InMemoryDirectory): DocumentStore {
  return new DocumentStore(new FolderFiles(ID, folder, { durable: true }))
}

describe('the stored files of a project in a folder that the user picked', () => {
  it('are its document files, backups, and snapshots, and no other file of the folder', async () => {
    const files = await storeOfFolder(await pickedFolder()).storedFiles(ID)

    expect([...files.keys()].sort()).toEqual(OWN_PATHS)
  })

  it('are read without opening another file or listing another folder', async () => {
    const folder = await pickedFolder()
    const reads = vi.spyOn(folder, 'readFile')
    const listings = vi.spyOn(folder, 'list')

    await storeOfFolder(folder).storedFiles(ID)

    const opened = reads.mock.calls.map(([path]) => path).filter((p) => !p.startsWith('.house-'))
    expect(opened.sort()).toEqual([secondDocumentFileName(99), 'vernacular.json'])
    expect(listings).not.toHaveBeenCalledWith('photos')
    expect(listings).not.toHaveBeenCalledWith('assets')
  })
})

describe('the assets of an archive store', () => {
  it('are no stored file of its project, and its bundle export still carries them', async () => {
    const store = new ZipBundleProjectStore(ID)
    await store.save(
      ID,
      createEmptyProject({ name: 'Invented', units: 'metric', period: 'modern', appVersion: '0' }),
    )
    await store.assetCache().put('ab'.repeat(32), ASSET_BYTES)

    const stored = [...(await store.storedFiles(ID)).keys()]
    const entries = unzipFolder(await store.exportBundle())

    expect(stored).toEqual(['vernacular.json'])
    expect(entries.get(ASSET_PATH)).toEqual(ASSET_BYTES)
  })
})
