// @vitest-environment node
// Reads .building archives; node aligns Uint8Array realms with fflate.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { createEmptyProject, createFloor, createFurnitureInstance, renameProject } from '../../core'
import type { Project } from '../../core'
import { ZipBundleProjectStore, bundleFilename } from '../../storage'
import { currentBytes } from '../../tests/storage/conformance/conformance-documents'
import {
  createTestPorts,
  openOrThrow,
  placeDocument,
  storedName,
  storedProject,
  workspaceRequest,
} from '../handle/handle-test-kit'
import type { DocumentHandle } from '../handle/handle-types'
import type { TestPorts } from '../handle/handle-test-kit'
import { exportArchive } from './export-archive'

const PROJECT_ID = 'a'
const STEP_NAME = 'Named by a step that is not committed'
const PROJECT_NAME = 'House with a chair'
const CHAIR_HASH = 'f'.repeat(64)
const CHAIR_BYTES = Uint8Array.of(0x67, 0x6c, 0x54, 0x46, 1, 2, 3)
const CHAIR_FOOTPRINT = { width: 600, depth: 600 }

/** A new project with one floor that holds a piece of furniture from the user library. */
function projectWithChair(): Project {
  const project = createEmptyProject({
    name: PROJECT_NAME,
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const floor = createFloor('Ground', { id: 'ground' })
  floor.furniture = [
    createFurnitureInstance({
      assetRef: { scope: 'user', contentHash: CHAIR_HASH },
      position: { x: 0, y: 0 },
      footprint: CHAIR_FOOTPRINT,
    }),
  ]
  project.floors = [floor]
  return project
}

/**
 * From now on the asset pools of the workspace read normally until `hold` is called; after it,
 * each read waits for `release`, and `reached` resolves at the first one.
 */
function gateAssetReads(ports: TestPorts) {
  let reach: () => void = () => undefined
  let release: () => void = () => undefined
  const reached = new Promise<void>((resolve) => (reach = resolve))
  const released = new Promise<void>((resolve) => (release = resolve))
  let held = false
  const realAssets = ports.workspace.assets.bind(ports.workspace)
  ports.workspace.assets = (id) => {
    const pool = realAssets(id)
    return {
      has: (hash) => pool.has(hash),
      put: (hash, bytes) => pool.put(hash, bytes),
      get: async (hash) => {
        if (held) {
          reach()
          await released
        }
        return pool.get(hash)
      },
    }
  }
  return { reached, release: () => release(), hold: () => void (held = true) }
}

async function openStored(): Promise<{ ports: TestPorts; handle: DocumentHandle }> {
  const ports = createTestPorts()
  await placeDocument(ports, PROJECT_ID, currentBytes())
  return { ports, handle: await openOrThrow(ports, workspaceRequest(PROJECT_ID)) }
}

async function documentIn(archive: Uint8Array): Promise<Project> {
  const store = await ZipBundleProjectStore.fromBundle(PROJECT_ID, archive)
  return storedProject(store, PROJECT_ID)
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

describe('an export of the open project while a transaction of its session is open', () => {
  it('packs the committed document without the steps and names the file after the committed name', async () => {
    const { ports, handle } = await openStored()
    const committedName = await storedName(ports.workspace, PROJECT_ID)
    handle.session.beginTransaction('Rename').dispatch(renameProject(STEP_NAME))

    const result = await exportArchive(handle)

    if (!result.ok) throw new Error(`Expected the export to succeed: ${result.message}`)
    expect((await documentIn(result.bytes)).meta.name).toBe(committedName)
    expect(result.fileName).toBe(bundleFilename(committedName))
  })

  it('packs a change that was committed before the transaction began', async () => {
    const { handle } = await openStored()
    handle.session.dispatch(renameProject('Committed name'))
    handle.session.beginTransaction('Rename').dispatch(renameProject(STEP_NAME))

    const result = await exportArchive(handle)

    if (!result.ok) throw new Error(`Expected the export to succeed: ${result.message}`)
    expect((await documentIn(result.bytes)).meta.name).toBe('Committed name')
  })

  it('leaves the transaction open, so a later commit keeps the steps', async () => {
    const { handle } = await openStored()
    const transaction = handle.session.beginTransaction('Rename')
    transaction.dispatch(renameProject(STEP_NAME))

    await exportArchive(handle)

    expect(transaction.isOpen()).toBe(true)
    expect(handle.session.getProject().meta.name).toBe(STEP_NAME)
  })
})

describe('an export during which a transaction of its session starts', () => {
  it('packs the project as it was before the transaction', async () => {
    const ports = createTestPorts()
    await ports.workspace.assets(PROJECT_ID).put(CHAIR_HASH, CHAIR_BYTES)
    const gate = gateAssetReads(ports)
    const request = { ...workspaceRequest(PROJECT_ID), create: projectWithChair }
    const handle = await openOrThrow(ports, request)
    await handle.flush()
    gate.hold()

    const exporting = exportArchive(handle)
    await gate.reached
    handle.session.beginTransaction('Rename').dispatch(renameProject(STEP_NAME))
    gate.release()
    const result = await exporting

    if (!result.ok) throw new Error(`Expected the export to succeed: ${result.message}`)
    expect(handle.session.getProject().meta.name).toBe(STEP_NAME)
    expect((await documentIn(result.bytes)).meta.name).toBe(PROJECT_NAME)
    expect(result.fileName).toBe(bundleFilename(PROJECT_NAME))
    expect(result.missingAssets).toEqual([])
  })
})
