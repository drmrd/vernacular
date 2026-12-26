import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createEmptyProject } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { SubdirectoryPort } from '../fs/subdirectory-port'
import { SnapshotStore } from '../snapshots/snapshot-store'
import { WorkspaceFiles } from './workspace-files'

const BROKEN_ID = 'broken'
const HEALTHY_ID = 'alpha'
const ROLLING_SNAPSHOT_TIME = 1000
const HEALTHY_SNAPSHOT_TIME = 2000
const OLDER_RECOVERED_COPY_TIME = 3000
const NEWER_RECOVERED_COPY_TIME = 4000

const project = createEmptyProject({
  name: 'Never saved',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})

const undecodable = new TextEncoder().encode('not json')

async function neverSaved(root: DirectoryPort, id: string, time: number): Promise<void> {
  await new SnapshotStore(new SubdirectoryPort(root, id), { now: () => time }).writeSnapshot(
    project,
  )
}

async function restorableBytes(): Promise<Uint8Array> {
  const scratch = new InMemoryDirectory()
  await neverSaved(scratch, HEALTHY_ID, ROLLING_SNAPSHOT_TIME)
  const bytes = await scratch.readFile(
    `${HEALTHY_ID}/.house-autosave/snapshot-${ROLLING_SNAPSHOT_TIME}.json`,
  )
  expect(bytes).toBeDefined()
  return bytes!
}

function recoveredPath(id: string, time: number): string {
  return `${id}/.house-autosave/recovered-${time}.json`
}

function recoverableIdsOf(root: DirectoryPort): Promise<string[]> {
  return new WorkspaceFiles(root, { durable: true })
    .recoverableProjects()
    .then((projects) => projects.map((entry) => entry.id))
}

/** Test support: passes every call through, but rejects each read whose path the predicate picks. */
function failingReads(inner: DirectoryPort, fails: (path: string) => boolean): DirectoryPort {
  return {
    readFile: (path) =>
      fails(path) ? Promise.reject(new Error('read failed')) : inner.readFile(path),
    writeFile: (path, bytes) => inner.writeFile(path, bytes),
    removeFile: (path) => inner.removeFile(path),
    list: (prefix) => inner.list(prefix),
    modifiedAt: (path) => inner.modifiedAt(path),
    removeTree: (prefix) => inner.removeTree(prefix),
    byteLengthOf: (path) => inner.byteLengthOf(path),
  }
}

describe('recoverableProjects when a copy of a never-saved project does not decode', () => {
  it('still lists a project whose newest rolling snapshot does not decode while an older one does', async () => {
    const root = new InMemoryDirectory()
    await neverSaved(root, HEALTHY_ID, ROLLING_SNAPSHOT_TIME)
    await root.writeFile(
      `${HEALTHY_ID}/.house-autosave/snapshot-${HEALTHY_SNAPSHOT_TIME}.json`,
      undecodable,
    )

    expect(await new WorkspaceFiles(root, { durable: true }).recoverableProjects()).toEqual([
      { id: HEALTHY_ID, newestSnapshotAt: HEALTHY_SNAPSHOT_TIME },
    ])
  })

  it('still lists a project whose newer recovered copy does not decode while a rolling snapshot does', async () => {
    const root = new InMemoryDirectory()
    await neverSaved(root, HEALTHY_ID, ROLLING_SNAPSHOT_TIME)
    await root.writeFile(recoveredPath(HEALTHY_ID, OLDER_RECOVERED_COPY_TIME), undecodable)

    expect(await recoverableIdsOf(root)).toEqual([HEALTHY_ID])
  })

  it('leaves out a project whose only copy is a recovered copy that does not decode', async () => {
    const root = new InMemoryDirectory()
    await neverSaved(root, HEALTHY_ID, HEALTHY_SNAPSHOT_TIME)
    await root.writeFile(recoveredPath(BROKEN_ID, OLDER_RECOVERED_COPY_TIME), undecodable)

    expect(await recoverableIdsOf(root)).toEqual([HEALTHY_ID])
  })

  it('lists a project whose older recovered copy decodes while its newer one and its rolling snapshot do not', async () => {
    const root = new InMemoryDirectory()
    await root.writeFile(
      `${HEALTHY_ID}/.house-autosave/snapshot-${ROLLING_SNAPSHOT_TIME}.json`,
      undecodable,
    )
    await root.writeFile(
      recoveredPath(HEALTHY_ID, OLDER_RECOVERED_COPY_TIME),
      await restorableBytes(),
    )
    await root.writeFile(recoveredPath(HEALTHY_ID, NEWER_RECOVERED_COPY_TIME), undecodable)

    expect(await recoverableIdsOf(root)).toEqual([HEALTHY_ID])
  })
})

describe('recoverableProjects when a copy of a never-saved project cannot be read', () => {
  let warn: MockInstance<typeof console.warn>

  afterEach(() => {
    warn.mockRestore()
  })

  it('lists a project whose rolling snapshot does not decode and whose recovered copy read rejects, without a warning', async () => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const root = new InMemoryDirectory()
    await root.writeFile(
      `${BROKEN_ID}/.house-autosave/snapshot-${ROLLING_SNAPSHOT_TIME}.json`,
      undecodable,
    )
    await root.writeFile(recoveredPath(BROKEN_ID, OLDER_RECOVERED_COPY_TIME), Uint8Array.of(1))
    const failing = failingReads(root, (path) => path.includes('/recovered-'))

    expect(await recoverableIdsOf(failing)).toEqual([BROKEN_ID])
    expect(warn).not.toHaveBeenCalled()
  })
})
