import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findOriginPrivateRoot } from './opfs-probe'
import { originPrivateRoot } from './origin-private-root'

const UNKNOWN_ERROR_MESSAGE = 'The operation failed for an unknown transient reason'

function stubStorageManager(getDirectory: () => Promise<unknown>): void {
  vi.stubGlobal('navigator', { storage: { getDirectory } })
}

function stubBrowserWithoutStorageManager(): void {
  vi.stubGlobal('navigator', {})
}

function aRootDirectory(): FileSystemDirectoryHandle {
  const root: unknown = { kind: 'directory', name: '' }
  return root as FileSystemDirectoryHandle
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('originPrivateRoot', () => {
  it('gives the root directory that the browser gives', async () => {
    const root = aRootDirectory()
    stubStorageManager(() => Promise.resolve(root))

    await expect(originPrivateRoot()).resolves.toBe(root)
  })

  it('rejects, and does not throw, where the browser has no storage manager', async () => {
    stubBrowserWithoutStorageManager()
    let pending: Promise<FileSystemDirectoryHandle> | undefined

    expect(() => {
      pending = originPrivateRoot()
    }).not.toThrow()

    await expect(pending).rejects.toThrow()
  })
})

function unknownError(): Promise<never> {
  return Promise.reject(new DOMException(UNKNOWN_ERROR_MESSAGE, 'UnknownError'))
}

/** A `getDirectory` that rejects the first `refusals` calls and then gives `root`. */
function refusingFirst(refusals: number, root: FileSystemDirectoryHandle) {
  let calls = 0
  return vi.fn(() => {
    calls += 1
    return calls > refusals ? Promise.resolve(root) : unknownError()
  })
}

describe('findOriginPrivateRoot', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    [0, 0],
    [2, 200],
  ])('gives the root when the call rejects %i times and then answers', async (refusals, waits) => {
    const root = aRootDirectory()
    const getDirectory = refusingFirst(refusals, root)
    stubStorageManager(getDirectory)

    const found = findOriginPrivateRoot()
    await vi.advanceTimersByTimeAsync(waits)

    await expect(found).resolves.toBe(root)
    expect(getDirectory).toHaveBeenCalledTimes(refusals + 1)
  })

  it('waits 100 ms before each further attempt, and gives undefined after the third', async () => {
    const getDirectory = vi.fn(unknownError)
    stubStorageManager(getDirectory)
    const answers: unknown[] = []

    void findOriginPrivateRoot().then((root) => answers.push(root))

    for (const calls of [1, 2]) {
      await vi.advanceTimersByTimeAsync(99)
      expect(getDirectory).toHaveBeenCalledTimes(calls)
      await vi.advanceTimersByTimeAsync(1)
      expect(getDirectory).toHaveBeenCalledTimes(calls + 1)
    }
    expect(answers).toEqual([undefined])
  })

  it('makes as many attempts, as far apart, as the options say', async () => {
    const getDirectory = vi.fn(unknownError)
    stubStorageManager(getDirectory)

    const found = findOriginPrivateRoot({ attempts: 2, waitMilliseconds: 500 })
    await vi.advanceTimersByTimeAsync(499)
    expect(getDirectory).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)

    await expect(found).resolves.toBeUndefined()
    expect(getDirectory).toHaveBeenCalledTimes(2)
  })

  it('gives undefined where the browser has no storage manager, and never rejects', async () => {
    stubBrowserWithoutStorageManager()

    const found = findOriginPrivateRoot()
    await vi.advanceTimersByTimeAsync(200)

    await expect(found).resolves.toBeUndefined()
  })
})
