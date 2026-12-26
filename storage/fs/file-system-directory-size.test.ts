import { describe, expect, it, vi } from 'vitest'
import { fakeFileSystemRoot } from './fake-file-system-root-test-support'
import { FileSystemDirectory } from './file-system-directory'

describe('the size of a file of a FileSystemDirectory', () => {
  it('is known without reading the content', async () => {
    const root = fakeFileSystemRoot()
    const directory = new FileSystemDirectory(root.handle)
    await directory.writeFile('doc.json', Uint8Array.of(1, 2, 3))
    const stored = await root.handle.getFileHandle('doc.json')
    const file = await stored.getFile()
    const content = vi.spyOn(file, 'arrayBuffer')
    vi.spyOn(stored, 'getFile').mockResolvedValue(file)

    const size = await directory.byteLengthOf('doc.json')

    expect(size).toBe(3)
    expect(content).not.toHaveBeenCalled()
  })
})
