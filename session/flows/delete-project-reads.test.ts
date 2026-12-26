import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { treeOf } from '../../storage/documents/document-store-test-kit'
import { createTestPorts } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import {
  SECOND_FILE_NAME,
  documentReferring,
  placeSecondFile,
} from '../handle/second-file-test-kit'
import { FIRST_ID, SECOND_ID } from './card-flows-test-kit'
import { deleteProject } from './delete-project'
import { EMPTY_LIBRARY, putInPool, storeUsing } from './delete-project-test-kit'

const NEVER_SAVED_ID = 'never-saved'
const SNAPSHOT = '.house-autosave/snapshot-1764000000000.json'
const COPIES_OF_A_SAVED_PROJECT = [
  `${SECOND_ID}/.house-autosave/session-start.json`,
  `${SECOND_ID}/${SNAPSHOT}`,
  `${SECOND_ID}/.house-backups/kept.json`,
]
const SNAPSHOT_OF_A_NEVER_SAVED_PROJECT = `${NEVER_SAVED_ID}/${SNAPSHOT}`

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** The stored files that the delete of the first project reads, each as often as it is read. */
async function filesReadByTheDelete(ports: TestPorts, own: string): Promise<string[]> {
  const stored = await treeOf(ports.root)
  const reads = vi.spyOn(ports.root, 'readFile')

  const request = { id: FIRST_ID, libraryHashes: EMPTY_LIBRARY }
  const result = await deleteProject(ports, undefined, request)

  expect(result).toMatchObject({ ok: true, removedAssets: [own] })
  return reads.mock.calls
    .map(([path]) => path)
    .filter((path) => path in stored)
    .sort()
}

describe('the files that a delete reads to find the assets that copies name', () => {
  it('are the copies of the other projects, each one time, and no saved main document', async () => {
    const ports = createTestPorts()
    const own = await putInPool(ports, 'only the deleted project uses')
    await storeUsing(ports, FIRST_ID, [own])
    await storeUsing(ports, SECOND_ID, [])
    for (const path of [...COPIES_OF_A_SAVED_PROJECT, SNAPSHOT_OF_A_NEVER_SAVED_PROJECT]) {
      await ports.root.writeFile(path, documentReferring([]))
    }
    await placeSecondFile(ports, NEVER_SAVED_ID, documentReferring([]))

    const read = await filesReadByTheDelete(ports, own)

    // A project with no main document has nothing but copies, so its second file is one.
    const copies = [
      ...COPIES_OF_A_SAVED_PROJECT,
      SNAPSHOT_OF_A_NEVER_SAVED_PROJECT,
      `${NEVER_SAVED_ID}/${SECOND_FILE_NAME}`,
    ]
    expect(read).toEqual(copies.sort())
  })
})
