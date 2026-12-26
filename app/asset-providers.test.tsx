import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { useAssetRegistry } from '../bridge'
import { createEmptyProject, createFloor, encodeDocument, type Project } from '../core'
import type { AssetService, DocumentHandle } from '../session'
import {
  createTestPorts,
  IN_FOLDER,
  openOrThrow,
  rememberFolder,
  workspaceRequest,
} from '../session/handle/handle-test-kit'
import { DirectoryAssetCache } from '../storage'
import { AssetProviders } from './asset-providers'
import { assetLibraryModule } from './asset-library-test-support'

const PROJECT_ID = 'drafthouse'
const SCOPE = 'pack:sample-pack@1.0.0'
const FLOOR_HASH = 'b0'.repeat(32)
const MODEL_HASH = 'a1'.repeat(32)
const OTHER_MODEL_HASH = 'c2'.repeat(32)
const MODEL = Uint8Array.of(4, 5, 6)

const handles: DocumentHandle[] = []

afterEach(async () => {
  cleanup()
  await act(async () => {
    await Promise.all(handles.splice(0).map((handle) => handle.close()))
  })
  vi.restoreAllMocks()
  window.history.replaceState(null, '', '/')
})

function drafthouse(): Project {
  const base = createEmptyProject({
    name: 'Drafthouse',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0-test',
  })
  return { ...base, floors: [createFloor('Ground')] }
}

async function openPage(search: string) {
  window.history.replaceState(null, '', `/${search}`)
  const ports = createTestPorts({ durable: true })
  await ports.workspace.save(PROJECT_ID, drafthouse())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  handles.push(handle)
  const { createAssetLibrary } = await assetLibraryModule(() => Promise.resolve([]))

  return () =>
    render(
      <StrictMode>
        <AssetProviders handle={handle} library={createAssetLibrary()}>
          <p>page content</p>
        </AssetProviders>
      </StrictMode>,
    )
}

describe('AssetProviders', () => {
  it('ignores the surfaceTextures parameter of a development page address and prints no notice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const value = encodeURIComponent(`floor:${SCOPE}#${FLOOR_HASH},roof:${SCOPE}#${FLOOR_HASH}`)

    const mount = await openPage(`?surfaceTextures=${value}`)
    mount()

    expect(screen.getByText('page content')).toBeTruthy()
    expect(
      warn.mock.calls.filter(([message]) => String(message).includes('surfaceTextures')),
    ).toEqual([])
  })
})

/** A project in a folder whose own pool holds a model that no library has. */
async function openFolderWithModel(modelHash: string): Promise<DocumentHandle> {
  const ports = createTestPorts()
  const bytes = encodeDocument(drafthouse(), undefined).bytes
  const directory = await rememberFolder(ports, PROJECT_ID, bytes)
  await new DirectoryAssetCache(directory).put(modelHash, MODEL)
  const handle = await openOrThrow(ports, { id: PROJECT_ID, location: IN_FOLDER })
  handles.push(handle)
  return handle
}

/** A library with an empty user library and packs that hold nothing. */
async function emptyLibrary() {
  const { createAssetLibrary } = await assetLibraryModule(() => Promise.resolve([]))
  return createAssetLibrary()
}

/** The providers of `handle`, and each registry that a consumer below them was given. */
async function renderWithRegistry(handle: DocumentHandle) {
  const library = await emptyLibrary()
  const given: AssetService[] = []
  function Consumer() {
    given.push(useAssetRegistry())
    return null
  }
  const page = (open: DocumentHandle, from = library) => (
    <AssetProviders handle={open} library={from}>
      <Consumer />
    </AssetProviders>
  )
  const { rerender } = render(page(handle))
  return {
    registry: () => given.at(-1)!,
    show: (open: DocumentHandle, from = library) => rerender(page(open, from)),
  }
}

function userModel(contentHash: string) {
  return { scope: 'user', contentHash } as const
}

describe('the asset registry of an open project', () => {
  it('resolves a model that only the folder of the project holds', async () => {
    const page = await renderWithRegistry(await openFolderWithModel(MODEL_HASH))

    const resolution = await page.registry().resolve(userModel(MODEL_HASH))

    expect(resolution).toMatchObject({ outcome: 'resolved', bytes: MODEL })
  })

  it('is the same object on a second render, and another one for another handle', async () => {
    const handle = await openFolderWithModel(MODEL_HASH)
    const other = await openFolderWithModel(OTHER_MODEL_HASH)
    const page = await renderWithRegistry(handle)
    const first = page.registry()

    page.show(handle)
    expect(page.registry()).toBe(first)

    page.show(other)
    expect(page.registry()).not.toBe(first)
    const ofOther = await page.registry().resolve(userModel(OTHER_MODEL_HASH))
    expect(ofOther).toMatchObject({ outcome: 'resolved', bytes: MODEL })
    const ofFirst = await page.registry().resolve(userModel(MODEL_HASH))
    expect(ofFirst).toMatchObject({ outcome: 'missing' })
  })

  it('is another object for another library', async () => {
    const handle = await openFolderWithModel(MODEL_HASH)
    const page = await renderWithRegistry(handle)
    const first = page.registry()

    page.show(handle, await emptyLibrary())

    expect(page.registry()).not.toBe(first)
  })
})
