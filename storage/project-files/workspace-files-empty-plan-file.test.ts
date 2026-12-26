import { describe, expect, it } from 'vitest'
import { createEmptyProject } from '../../core'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { SubdirectoryPort } from '../fs/subdirectory-port'
import { SnapshotStore } from '../snapshots/snapshot-store'
import { WorkspaceFiles } from './workspace-files'

const NO_BYTES = new Uint8Array()
const NOT_JSON = new TextEncoder().encode('not json')
const OLDER_TIME = 1000
const NEWER_TIME = 2000

const project = createEmptyProject({
  name: 'Interrupted',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})

async function snapshotAt(root: InMemoryDirectory, id: string, time: number): Promise<void> {
  await new SnapshotStore(new SubdirectoryPort(root, id), { now: () => time }).writeSnapshot(
    project,
  )
}

function planFile(root: InMemoryDirectory, id: string, bytes: Uint8Array): Promise<void> {
  return root.writeFile(`${id}/vernacular.json`, bytes)
}

describe('recoverableProjects beside plan files', () => {
  it('names a project whose plan file has no bytes, with the time of its newest snapshot', async () => {
    const root = new InMemoryDirectory()
    await snapshotAt(root, 'interrupted', OLDER_TIME)
    await snapshotAt(root, 'interrupted', NEWER_TIME)
    await planFile(root, 'interrupted', NO_BYTES)
    await snapshotAt(root, 'never-saved', OLDER_TIME)

    expect(await new WorkspaceFiles(root, { durable: true }).recoverableProjects()).toEqual([
      { id: 'never-saved', newestSnapshotAt: OLDER_TIME },
      { id: 'interrupted', newestSnapshotAt: NEWER_TIME },
    ])
  })

  it('leaves out an empty plan file with no copy that restores, and a plan file with bytes', async () => {
    const root = new InMemoryDirectory()
    await planFile(root, 'no-copy', NO_BYTES)
    await planFile(root, 'empty-copy', NO_BYTES)
    await root.writeFile(`empty-copy/.house-autosave/snapshot-${NEWER_TIME}.json`, NO_BYTES)
    await planFile(root, 'broken-copy', NO_BYTES)
    await root.writeFile(`broken-copy/.house-autosave/snapshot-${NEWER_TIME}.json`, NOT_JSON)
    await planFile(root, 'saved', currentBytes())
    await snapshotAt(root, 'saved', NEWER_TIME)
    await planFile(root, 'damaged', NOT_JSON)
    await snapshotAt(root, 'damaged', NEWER_TIME)

    expect(await new WorkspaceFiles(root, { durable: true }).recoverableProjects()).toEqual([])
  })
})
