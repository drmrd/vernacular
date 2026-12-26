// @vitest-environment node
// Reads .building archives; node aligns Uint8Array realms with fflate.
import { describe, expect, it } from 'vitest'
import { encodeDocument } from '../../core'
import type { Project } from '../../core'
import { InMemoryProjectStore } from '../../storage'
import type { DirectoryPort } from '../../storage'
import { AUTOSAVE_DIRECTORY } from '../../storage/snapshots/snapshot-store'
import { soundProject } from '../../tests/storage/conformance/conformance-documents'
import type { DocumentHandle } from '../handle/handle-types'
import {
  DOCUMENT_FILE,
  IN_FOLDER,
  createTestPorts,
  handleOf,
  openOrThrow,
  placeDocument,
  rememberFolder,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import { folderRecord } from '../projects/rebuild-test-kit'
import { filesOfArchive } from './card-flows-test-kit'
import { exportArchive } from './export-archive'
import { exportProject } from './export-project'
import { restoreSnapshot } from './restore-snapshot'

const OLDER_BUILD = 'an-older-build'
const RUNNING_BUILD = 'the-running-build'
const ID = 'a'

/** A project that an older build stored, and where its files are. */
interface Stored {
  readonly ports: TestPorts
  readonly directory: DirectoryPort
  /** The folder of the project inside `directory`, empty for the root, else ending in a slash. */
  readonly prefix: string
  readonly open: () => Promise<DocumentHandle>
}

function olderBytes(): Uint8Array {
  const project = soundProject()
  const meta = { ...project.meta, appVersion: OLDER_BUILD }
  return encodeDocument({ ...project, meta }, undefined).bytes
}

/** The workspace is given the build, as the composition root of the application gives it. */
async function inTheWorkspace(): Promise<Stored> {
  const base = createTestPorts({ build: RUNNING_BUILD })
  const workspace = new InMemoryProjectStore(base.root, { appVersion: RUNNING_BUILD })
  const ports: TestPorts = { ...base, workspace }
  await placeDocument(ports, ID, olderBytes())
  const open = () => openOrThrow(ports, workspaceRequest(ID))
  return { ports, directory: ports.root, prefix: `${ID}/`, open }
}

async function inAFolder(): Promise<Stored> {
  const ports = createTestPorts({ build: RUNNING_BUILD })
  const directory = await rememberFolder(ports, ID, olderBytes())
  await ports.index.put(folderRecord(ID))
  const open = () => openOrThrow(ports, { id: ID, location: IN_FOLDER })
  return { ports, directory, prefix: '', open }
}

function buildNamedIn(bytes: Uint8Array | undefined): string {
  if (bytes === undefined) throw new Error('Expected a document file')
  return (JSON.parse(new TextDecoder().decode(bytes)) as Project).meta.appVersion
}

async function buildOfTheDocument({ directory, prefix }: Stored): Promise<string> {
  return buildNamedIn(await directory.readFile(`${prefix}${DOCUMENT_FILE}`))
}

/** The builds that the recovery copies of the project name, each once. */
async function buildsOfTheRecoveryCopies({ directory, prefix }: Stored): Promise<string[]> {
  const folder = `${prefix}${AUTOSAVE_DIRECTORY}`
  const names = await directory.list(folder)
  const builds = await Promise.all(
    names.map(async (name) => buildNamedIn(await directory.readFile(`${folder}/${name}`))),
  )
  return [...new Set(builds)]
}

async function buildOfTheOpenExport(handle: DocumentHandle): Promise<string> {
  const result = await exportArchive(handle)
  if (!result.ok) throw new Error(`Expected an archive: ${result.message}`)
  return buildNamedIn(filesOfArchive(result.bytes).get(DOCUMENT_FILE))
}

describe.each([
  ['in the workspace', inTheWorkspace],
  ['in a folder', inAFolder],
])('a project of an older build stored %s', (_where, store) => {
  it('names the running build in the document that a save writes', async () => {
    const stored = await store()
    const handle = await stored.open()

    await handle.save()

    expect(await buildOfTheDocument(stored)).toBe(RUNNING_BUILD)
  })

  it('names the running build in a recovery copy of the open project', async () => {
    const stored = await store()
    const handle = await stored.open()

    await handle.snapshots.writeSnapshot(handle.session.getProject())

    expect(await buildsOfTheRecoveryCopies(stored)).toEqual([RUNNING_BUILD])
  })

  it('names the running build in the export of the open project', async () => {
    const stored = await store()

    expect(await buildOfTheOpenExport(await stored.open())).toBe(RUNNING_BUILD)
  })

  it('names the running build in the export from its card, when it is closed', async () => {
    const { ports } = await store()

    const result = await exportProject(ports, undefined, { id: ID })

    if (!result.ok) throw new Error(`Expected an archive: ${result.failure.kind}`)
    expect(buildNamedIn(filesOfArchive(result.bytes).get(DOCUMENT_FILE))).toBe(RUNNING_BUILD)
  })

  it('names the running build in the save and the export of a restored handle', async () => {
    const stored = await store()
    const handle = await stored.open()
    await handle.snapshots.writeSnapshot(handle.session.getProject())

    const restored = handleOf(await restoreSnapshot(handle))

    expect(await buildOfTheDocument(stored)).toBe(RUNNING_BUILD)
    expect(await buildOfTheOpenExport(restored)).toBe(RUNNING_BUILD)
  })
})
