import { describe, expect, it } from 'vitest'
import { ASSET_DIRECTORY_PREFIX } from '../directory-asset-cache'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { WorkspaceFiles } from './workspace-files'

const SOME_BYTES = Uint8Array.of(1)
const notADocument = new TextEncoder().encode('not json')

async function seededRoot(): Promise<InMemoryDirectory> {
  const root = new InMemoryDirectory()
  await root.writeFile('saved/vernacular.json', SOME_BYTES)
  await root.writeFile('saved/.house-autosave/snapshot-1.json', SOME_BYTES)
  await root.writeFile('undecodable/.house-autosave/snapshot-1.json', notADocument)
  await root.writeFile('second-file-only/vernacular.format-99.json', SOME_BYTES)
  await root.writeFile('backup-only/.house-backups/old.json', SOME_BYTES)
  await root.writeFile(`${ASSET_DIRECTORY_PREFIX}/abc123`, SOME_BYTES)
  return root
}

const filesOver = (root: InMemoryDirectory) => new WorkspaceFiles(root, { durable: true })

describe('the project directories of a workspace that hold no document file', () => {
  it('gives each of them in order, whatever its files hold, and leaves out the asset pool', async () => {
    const files = filesOver(await seededRoot())

    expect(await files.idsWithoutDocument()).toEqual([
      'backup-only',
      'second-file-only',
      'undecodable',
    ])
  })

  it('rejects when one listing rejects', async () => {
    const root = await seededRoot()
    const failure = new Error('listing failed')
    const list = root.list.bind(root)
    root.list = (prefix) => (prefix === 'undecodable' ? Promise.reject(failure) : list(prefix))

    await expect(filesOver(root).idsWithoutDocument()).rejects.toBe(failure)
  })
})
