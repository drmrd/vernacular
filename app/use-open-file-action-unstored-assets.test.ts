import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, waitFor } from '@testing-library/react'
import { house, IMAGE, MODEL, POOL_FOLDER } from '../session/flows/import-file-test-kit'
import type { TestPorts } from '../session/handle/handle-test-kit'
import { assetEntry, projectArchive } from '../storage/zip/zip-test-kit'
import {
  closeOpenedHandles,
  settleTheAction,
  shownWarnings,
  waitForOtherProject,
} from './action-test-support'
import { renderOpenFileAction } from './open-file-action-test-support'

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(async () => {
  cleanup()
  await closeOpenedHandles()
  vi.restoreAllMocks()
})

/** From now on the storage has no room for an asset. Other writes, the document included, work. */
function fillTheStorageForAssets(ports: TestPorts): void {
  const write = ports.root.writeFile.bind(ports.root)
  ports.root.writeFile = (path, bytes) =>
    path.startsWith(POOL_FOLDER)
      ? Promise.reject(new DOMException('the storage is full', 'QuotaExceededError'))
      : write(path, bytes)
}

/** A `.building` file of a project that uses a model and an image, with the assets of `carried`. */
async function houseFile(carried: readonly Uint8Array[]): Promise<File> {
  const { project } = await house()
  const bytes = projectArchive(
    project,
    await Promise.all(carried.map((asset) => assetEntry(asset))),
  )
  return new File([bytes.slice().buffer], 'house.building')
}

/** Imports `file` with a storage that `prepare` has changed, and waits for the project to open. */
async function importInto(file: File, prepare: (ports: TestPorts) => void) {
  const { ports, handle, result } = await renderOpenFileAction()
  prepare(ports)

  await act(async () => {
    await result.current.actions.onImportDroppedFile(file)
  })
  await waitForOtherProject(result, handle)
  await settleTheAction()

  return result
}

const roomForAll = () => undefined

describe('the warning for an import into a storage with no room for its assets', () => {
  it('shows no warning for the same file when the storage has room', async () => {
    const result = await importInto(await houseFile([MODEL, IMAGE]), roomForAll)

    expect(shownWarnings(result)).toEqual([])
  })

  it('says that the storage had no room, not that the file lacks the assets', async () => {
    const result = await importInto(await houseFile([MODEL, IMAGE]), fillTheStorageForAssets)

    await waitFor(() =>
      expect(shownWarnings(result)).toEqual([
        'The storage of this browser had no room for 2 of the assets this project uses. They show as missing.',
      ]),
    )
  })

  it('counts an asset that the file lacks apart from one that had no room', async () => {
    const result = await importInto(await houseFile([MODEL]), fillTheStorageForAssets)

    await waitFor(() =>
      expect([...shownWarnings(result)].sort()).toEqual([
        'The file did not include 1 of the assets this project uses. It shows as missing.',
        'The storage of this browser had no room for 1 of the assets this project uses. It shows as missing.',
      ]),
    )
  })
})
