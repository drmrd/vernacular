import type { TestPorts } from './handle-test-kit'

/** Test support: a directory with a limit on its free room. */

/**
 * From now on `ports.root` has `freeBytes` of free room. A write needs free room for all its new
 * bytes while the old file is still there, and rejects with a `QuotaExceededError` without it. A
 * write that works takes up the bytes that the file gains, and a removal frees those of the file.
 */
export function limitRoom(ports: TestPorts, freeBytes: number): void {
  const { root } = ports
  const write = root.writeFile.bind(root)
  const remove = root.removeFile.bind(root)
  const lengthOf = async (path: string) => (await root.byteLengthOf(path)) ?? 0
  let free = freeBytes
  root.writeFile = async (path, bytes) => {
    const before = await lengthOf(path)
    if (bytes.byteLength > free) {
      throw new DOMException('the storage is full', 'QuotaExceededError')
    }
    free -= bytes.byteLength - before
    await write(path, bytes)
  }
  root.removeFile = async (path) => {
    const before = await lengthOf(path)
    await remove(path)
    free += before
  }
}
