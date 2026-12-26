import { describe, expect, it } from 'vitest'
import { assertDirectoryPortContract } from './directory-contract'
import { fakeFileSystemRoot } from './fake-file-system-root-test-support'
import { FileSystemDirectory } from './file-system-directory'

const OLD_BYTES = Uint8Array.of(1, 2, 3)
const NEW_BYTES = Uint8Array.of(4, 5)

assertDirectoryPortContract(
  'FileSystemDirectory over a file system in memory',
  () => new FileSystemDirectory(fakeFileSystemRoot().handle),
)

function directoryOverFake() {
  const root = fakeFileSystemRoot()
  return { root, directory: new FileSystemDirectory(root.handle) }
}

function quotaExceeded(): DOMException {
  return new DOMException('the storage is full', 'QuotaExceededError')
}

describe.each(['createWritable', 'write', 'close'] as const)(
  'a write of FileSystemDirectory that fails at %s',
  (step) => {
    it('rejects with that error and leaves no entry of a new file', async () => {
      const { root, directory } = directoryOverFake()
      const failure = quotaExceeded()
      root.failNext(step, failure)

      await expect(directory.writeFile('a/new', NEW_BYTES)).rejects.toBe(failure)

      expect(await directory.list('a')).toEqual([])
    })

    it('rejects with that error when the removal of the new file fails too', async () => {
      const { root, directory } = directoryOverFake()
      const failure = quotaExceeded()
      root.failNext(step, failure)
      root.failNext('removeEntry', new Error('the removal failed'))

      await expect(directory.writeFile('a/new', NEW_BYTES)).rejects.toBe(failure)

      expect(root.removals).toEqual(['new'])
    })

    it('keeps the old bytes of a file that was there', async () => {
      const { root, directory } = directoryOverFake()
      await directory.writeFile('a/old', OLD_BYTES)
      const failure = quotaExceeded()
      root.failNext(step, failure)

      await expect(directory.writeFile('a/old', NEW_BYTES)).rejects.toBe(failure)

      expect(await directory.readFile('a/old')).toEqual(OLD_BYTES)
    })
  },
)
