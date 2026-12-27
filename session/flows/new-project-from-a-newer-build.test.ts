// @vitest-environment node
// Reads .building archives and hashes files with the real digest.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyProject } from '../../core'
import { InMemoryAssetCache, exportProjectBundle } from '../../storage'
import {
  HIGHER_REVISION,
  UNKNOWN_FIELD,
  firstWallOf,
  metaOf,
  projectOf,
} from '../../tests/fixtures/projects/versions/fixture-documents'
import type { Json } from '../../tests/fixtures/projects/versions/fixture-documents'
import {
  currentBytes,
  documentOfHigherRevision,
} from '../../tests/storage/conformance/conformance-documents'
import { PROJECT_ID } from '../../tests/storage/conformance/conformance-run'
import { noticesOf } from '../handle/handle-refused-snapshots-test-kit'
import { DOCUMENT_FILE, createTestPorts, handleOf, placeDocument } from '../handle/handle-test-kit'
import type { TestPorts } from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import { openSecondFileAsNew } from './choose-kept-file'
import { choiceOf, storeProject } from './choose-kept-file-test-kit'
import { createNewProject } from './create-new-project'
import { importFile } from './import-file'
import type { ImportedFile } from './import-file'
import { openRecoveryCopyAsNew } from './recovery-copies'
import { SNAPSHOT_PATH, listedCopy } from './recovery-copies-test-kit'

const NEWER_NOTICE = 'saved-by-newer-build'

/** The bytes of a .building archive of the project that the document decodes to. */
async function archiveOf(document: Uint8Array): Promise<Uint8Array> {
  const exported = await exportProjectBundle('archived', projectOf(document), {
    assets: new InMemoryAssetCache(),
  })
  return exported.bytes
}

const FILE_KINDS: readonly {
  kind: string
  fileOf: (document: Uint8Array) => Promise<ImportedFile>
}[] = [
  { kind: '.json', fileOf: async (bytes) => ({ name: 'house.json', bytes }) },
  {
    kind: '.building',
    fileOf: async (document) => ({ name: 'house.building', bytes: await archiveOf(document) }),
  },
]

async function imported(ports: TestPorts, file: ImportedFile): Promise<DocumentHandle> {
  return handleOf(await importFile(ports, undefined, file))
}

/** The document that the store holds for the handle, as parsed JSON. */
async function storedDocument(ports: TestPorts, handle: DocumentHandle): Promise<Json> {
  const bytes = await ports.root.readFile(`${handle.id}/${DOCUMENT_FILE}`)
  return JSON.parse(new TextDecoder().decode(bytes))
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe.each(FILE_KINDS)('an import of a $kind file', ({ fileOf }) => {
  it('tells once that a newer version saved it', async () => {
    const ports = createTestPorts()

    const handle = await imported(ports, await fileOf(documentOfHigherRevision()))

    expect(handle.session.getProject().meta.schemaRevision).toBe(HIGHER_REVISION)
    const notices = noticesOf(handle)
    await handle.save()
    expect(notices).toEqual([NEWER_NOTICE])
  })

  it('raises no notice when this build saved it', async () => {
    const ports = createTestPorts()

    const handle = await imported(ports, await fileOf(currentBytes()))

    expect(noticesOf(handle)).toEqual([])
  })

  it('keeps the unknown fields and the revision of a newer version in the first save', async () => {
    const ports = createTestPorts()

    const handle = await imported(ports, await fileOf(documentOfHigherRevision()))

    const stored = await storedDocument(ports, handle)
    expect(metaOf(stored).schemaRevision).toBe(HIGHER_REVISION)
    expect(firstWallOf(stored)[UNKNOWN_FIELD]).toBe(1)
  })
})

describe('a new project that starts from a stored copy of a newer version', () => {
  it('tells that a newer version saved a recovery copy opened as new', async () => {
    const ports = createTestPorts()
    await placeDocument(ports, PROJECT_ID, currentBytes())
    await ports.root.writeFile(`${PROJECT_ID}/${SNAPSHOT_PATH}`, documentOfHigherRevision())
    const copy = await listedCopy(ports, PROJECT_ID, SNAPSHOT_PATH)

    const handle = handleOf(await openRecoveryCopyAsNew(ports, undefined, { id: PROJECT_ID, copy }))

    expect(handle.session.getProject().meta.schemaRevision).toBe(HIGHER_REVISION)
    expect(noticesOf(handle)).toEqual([NEWER_NOTICE])
  })

  it('tells that a newer version saved a second file opened as new', async () => {
    const ports = createTestPorts({ durable: true })
    await storeProject(ports, 'newer-main', documentOfHigherRevision())

    const handle = handleOf(await openSecondFileAsNew(ports, undefined, await choiceOf(ports)))

    expect(handle.session.getProject().meta.schemaRevision).toBe(HIGHER_REVISION)
    expect(noticesOf(handle)).toEqual([NEWER_NOTICE])
  })
})

describe('a new empty project', () => {
  it('raises no notice about a newer version', async () => {
    const ports = createTestPorts()
    const create = () =>
      createEmptyProject({
        name: 'Invented house',
        units: 'metric',
        period: 'modern',
        appVersion: '0.0.0',
      })

    const handle = handleOf(await createNewProject(ports, undefined, create))

    expect(noticesOf(handle)).toEqual([])
  })
})
