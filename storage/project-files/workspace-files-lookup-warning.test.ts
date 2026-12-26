import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createEmptyProject } from '../../core'
import type { DirectoryPort } from '../fs/directory-port'
import { InMemoryDirectory } from '../fs/in-memory-directory'
import { SubdirectoryPort } from '../fs/subdirectory-port'
import { SnapshotStore } from '../snapshots/snapshot-store'
import { WorkspaceFiles } from './workspace-files'

const BROKEN_ID = 'broken'
const HEALTHY_ID = 'alpha'
const BROKEN_SNAPSHOT_TIME = 1000
const RECOVERED_COPY_TIME = 3000
const HEALTHY_SNAPSHOT_TIME = 2000
const LOOKUP_FAILURE = new Error('lookup failed')

const project = createEmptyProject({
  name: 'Never saved',
  units: 'imperial',
  period: 'modern',
  appVersion: '0.0.0',
})

async function neverSaved(root: DirectoryPort, id: string, time: number): Promise<void> {
  await new SnapshotStore(new SubdirectoryPort(root, id), { now: () => time }).writeSnapshot(
    project,
  )
}

async function rootWithTwoNeverSavedProjects(): Promise<InMemoryDirectory> {
  const root = new InMemoryDirectory()
  await neverSaved(root, BROKEN_ID, BROKEN_SNAPSHOT_TIME)
  await neverSaved(root, HEALTHY_ID, HEALTHY_SNAPSHOT_TIME)
  return root
}

/** Test support: passes every call through, but rejects each member whose path the predicate picks. */
function failingUnder(
  inner: DirectoryPort,
  fails: {
    reads?: (path: string) => boolean
    lists?: (prefix: string) => boolean
    sizes?: (path: string) => boolean
  },
): DirectoryPort {
  return {
    readFile: (path) =>
      fails.reads?.(path) ? Promise.reject(LOOKUP_FAILURE) : inner.readFile(path),
    writeFile: (path, bytes) => inner.writeFile(path, bytes),
    removeFile: (path) => inner.removeFile(path),
    list: (prefix) => (fails.lists?.(prefix) ? Promise.reject(LOOKUP_FAILURE) : inner.list(prefix)),
    modifiedAt: (path) => inner.modifiedAt(path),
    removeTree: (prefix) => inner.removeTree(prefix),
    byteLengthOf: (path) =>
      fails.sizes?.(path) ? Promise.reject(LOOKUP_FAILURE) : inner.byteLengthOf(path),
  }
}

describe('recoverableProjects when the lookup of a never-saved project fails', () => {
  let warn: MockInstance<typeof console.warn>

  function silenceWarnings(): void {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  }

  afterEach(() => {
    warn.mockRestore()
  })

  function expectOneWarningNamingTheBrokenProject(): void {
    expect(warn).toHaveBeenCalledTimes(1)
    const [message, ...rest] = warn.mock.calls[0] ?? []
    expect(message).toEqual(expect.stringContaining(BROKEN_ID))
    expect(rest).toContain(LOOKUP_FAILURE)
  }

  it('warns once about the project and lists the others when its autosave directory cannot be listed', async () => {
    silenceWarnings()
    const failing = failingUnder(await rootWithTwoNeverSavedProjects(), {
      lists: (prefix) => prefix.startsWith(`${BROKEN_ID}/`),
    })

    const projects = await new WorkspaceFiles(failing, { durable: true }).recoverableProjects()

    expect(projects.map((project) => project.id)).toContain(HEALTHY_ID)
    expectOneWarningNamingTheBrokenProject()
  })

  it('warns once about the project and lists the others when its directory cannot be listed', async () => {
    silenceWarnings()
    const failing = failingUnder(await rootWithTwoNeverSavedProjects(), {
      lists: (prefix) => prefix === BROKEN_ID,
    })

    const projects = await new WorkspaceFiles(failing, { durable: true }).recoverableProjects()

    expect(projects.map((project) => project.id)).toContain(HEALTHY_ID)
    expectOneWarningNamingTheBrokenProject()
  })

  it('warns once about the project and lists the others when its recovery snapshot cannot be read', async () => {
    silenceWarnings()
    const root = new InMemoryDirectory()
    await neverSaved(root, HEALTHY_ID, HEALTHY_SNAPSHOT_TIME)
    await root.writeFile(
      `${BROKEN_ID}/.house-autosave/recovered-${RECOVERED_COPY_TIME}.json`,
      Uint8Array.of(1),
    )
    const failing = failingUnder(root, { reads: (path) => path.startsWith(`${BROKEN_ID}/`) })

    const projects = await new WorkspaceFiles(failing, { durable: true }).recoverableProjects()

    expect(projects.map((project) => project.id)).toContain(HEALTHY_ID)
    expectOneWarningNamingTheBrokenProject()
  })

  it('warns once and leaves out a project whose only snapshot name has no timestamp and whose recovered copy cannot be read', async () => {
    silenceWarnings()
    const root = new InMemoryDirectory()
    await neverSaved(root, HEALTHY_ID, HEALTHY_SNAPSHOT_TIME)
    await root.writeFile(`${BROKEN_ID}/.house-autosave/snapshot-x.json`, Uint8Array.of(1))
    await root.writeFile(
      `${BROKEN_ID}/.house-autosave/recovered-${RECOVERED_COPY_TIME}.json`,
      Uint8Array.of(1),
    )
    const failing = failingUnder(root, { reads: (path) => path.includes('/recovered-') })

    const projects = await new WorkspaceFiles(failing, { durable: true }).recoverableProjects()

    expect(projects.map((project) => project.id)).toEqual([HEALTHY_ID])
    expectOneWarningNamingTheBrokenProject()
  })

  it('warns once and leaves out only the project whose plan file size cannot be read', async () => {
    silenceWarnings()
    const root = await rootWithTwoNeverSavedProjects()
    await root.writeFile(`${BROKEN_ID}/vernacular.json`, new Uint8Array())
    await root.writeFile(`${HEALTHY_ID}/vernacular.json`, new Uint8Array())
    const failing = failingUnder(root, {
      sizes: (path) => path === `${BROKEN_ID}/vernacular.json`,
    })

    const projects = await new WorkspaceFiles(failing, { durable: true }).recoverableProjects()

    expect(projects.map((project) => project.id)).toEqual([HEALTHY_ID])
    expectOneWarningNamingTheBrokenProject()
  })
})
