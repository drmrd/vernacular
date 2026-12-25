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

/** From now on `method` of each pool rejects with an error that says nothing about room. */
function breakThePool(method: 'has' | 'put') {
  return (ports: TestPorts) => {
    const poolOf = ports.workspace.assets.bind(ports.workspace)
    ports.workspace.assets = (id) =>
      Object.assign(poolOf(id), {
        [method]: () => Promise.reject(new Error('the storage did not answer')),
      })
  }
}

const TWO_NOT_STORED =
  'This browser could not store 2 of the assets this project uses. Its storage may be full. They show as missing.'

describe('the warning for an import whose assets the browser does not store', () => {
  it('shows no warning for the same file when the storage has room', async () => {
    const result = await importInto(await houseFile([MODEL, IMAGE]), roomForAll)

    expect(shownWarnings(result)).toEqual([])
  })

  it('says that a full storage could not take the assets, not that the file lacks them', async () => {
    const result = await importInto(await houseFile([MODEL, IMAGE]), fillTheStorageForAssets)

    await waitFor(() => expect(shownWarnings(result)).toEqual([TWO_NOT_STORED]))
  })

  it.each(['has', 'put'] as const)(
    'does not say that there was no room when `%s` of the pool fails for another cause',
    async (method) => {
      const result = await importInto(await houseFile([MODEL, IMAGE]), breakThePool(method))

      await waitFor(() => expect(shownWarnings(result)).toEqual([TWO_NOT_STORED]))
    },
  )

  it('counts an asset that the file lacks apart from one that was not stored', async () => {
    const result = await importInto(await houseFile([MODEL]), fillTheStorageForAssets)

    await waitFor(() =>
      expect([...shownWarnings(result)].sort()).toEqual([
        'The file did not include 1 of the assets this project uses. It shows as missing.',
        'This browser could not store 1 of the assets this project uses. Its storage may be full. It shows as missing.',
      ]),
    )
  })
})
