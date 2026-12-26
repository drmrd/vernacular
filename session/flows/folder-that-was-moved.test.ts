import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CURRENT_SCHEMA_VERSION } from '../../core'
import { BrowserFolderAccess } from '../../storage'
import { MapHandles } from '../../storage/filesystem/folder-access-test-kit'
import { fakeFileSystemRoot } from '../../storage/fs/fake-file-system-root-test-support'
import {
  bytesOf,
  fixtureDocument,
  metaOf,
} from '../../tests/fixtures/projects/versions/fixture-documents'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import {
  DOCUMENT_FILE,
  IN_FOLDER,
  createTestPorts,
  handleOf,
  openOrThrow,
  placeDocument,
  workspaceRequest,
} from '../handle/handle-test-kit'
import { folderRecord } from '../projects/rebuild-test-kit'
import { exportProject } from './export-project'
import { openRecent } from './open-recent'

const CURRENT_ID = 'a'
const FOLDER_ID = 'in-a-folder'
const FOLDER_PROJECT_NAME = 'Kept in a folder'

/** The bytes of a sound project named `FOLDER_PROJECT_NAME`. */
function folderProjectBytes(): Uint8Array<ArrayBuffer> {
  const document = fixtureDocument(CURRENT_SCHEMA_VERSION)
  metaOf(document).name = FOLDER_PROJECT_NAME
  return new Uint8Array(bytesOf(document))
}

/**
 * A directory handle whose folder can be moved away and put back. While it is away, each read
 * fails with `NotFoundError`, and the browser still answers `granted` for both permission calls.
 */
async function folderThatCanMove(bytes: Uint8Array<ArrayBuffer>) {
  const { handle } = fakeFileSystemRoot()
  const writable = await (
    await handle.getFileHandle(DOCUMENT_FILE, { create: true })
  ).createWritable()
  await writable.write(bytes)
  await writable.close()
  let away = false
  const reach = <T>(read: () => Promise<T>): Promise<T> =>
    away ? Promise.reject(new DOMException('The folder was moved.', 'NotFoundError')) : read()
  const picked = {
    kind: 'directory',
    name: IN_FOLDER.folderName,
    queryPermission: () => Promise.resolve('granted'),
    requestPermission: () => Promise.resolve('granted'),
    getFileHandle: (name: string, options?: FileSystemGetFileOptions) =>
      reach(() => handle.getFileHandle(name, options)),
    getDirectoryHandle: (name: string, options?: FileSystemGetDirectoryOptions) =>
      reach(() => handle.getDirectoryHandle(name, options)),
    removeEntry: (name: string, options?: FileSystemRemoveOptions) =>
      reach(() => handle.removeEntry(name, options)),
    keys: () => {
      const entries = handle.keys()
      const listing = {
        next: () => reach(() => entries.next()),
        [Symbol.asyncIterator]: () => listing,
      }
      return listing
    },
  }
  return {
    handle: picked as unknown as FileSystemDirectoryHandle,
    moveAway: () => {
      away = true
    },
    putBack: () => {
      away = false
    },
  }
}

/** A tab with the project `a` open, and a second project in a folder that it remembers. */
async function openBesideAFolderProject() {
  const base = createTestPorts()
  await placeDocument(base, CURRENT_ID, currentBytes())
  const folder = await folderThatCanMove(folderProjectBytes())
  const handles = new MapHandles()
  await handles.put(FOLDER_ID, folder.handle)
  const ports = { ...base, folders: new BrowserFolderAccess(handles) }
  await ports.index.put(folderRecord(FOLDER_ID, { location: IN_FOLDER }))
  const current = await openOrThrow(ports, workspaceRequest(CURRENT_ID))
  return { ports, current, folder }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('a remembered folder that was moved, though the browser still grants access', () => {
  it('cannot be reached by an open from the recent list, and the open project stays open', async () => {
    const { ports, current, folder } = await openBesideAFolderProject()
    folder.moveAway()

    const result = await openRecent(ports, current, FOLDER_ID)

    expect(result).toEqual({ ok: false, failure: { kind: 'folder-unavailable' } })
    expect(await ports.locks.heldIds()).toEqual(new Set([CURRENT_ID]))
    expect(await current.save()).toEqual({ ok: true })
  })

  it('cannot be reached by an export', async () => {
    const { ports, current, folder } = await openBesideAFolderProject()
    folder.moveAway()

    const result = await exportProject(ports, current, { id: FOLDER_ID })

    expect(result).toEqual({ ok: false, failure: { kind: 'folder-unavailable' } })
  })

  it('opens from the recent list again once the folder is back', async () => {
    const { ports, current, folder } = await openBesideAFolderProject()
    folder.moveAway()
    const whileAway = await openRecent(ports, current, FOLDER_ID)
    expect(whileAway).toEqual({ ok: false, failure: { kind: 'folder-unavailable' } })
    folder.putBack()

    const handle = handleOf(await openRecent(ports, current, FOLDER_ID))

    expect(handle.session.getProject().meta.name).toBe(FOLDER_PROJECT_NAME)
  })
})
