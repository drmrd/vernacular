import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { createEmptyProject, createFloor, type Project } from '../core'
import type { DocumentHandle } from '../session'
import { assetLibraryModule } from './asset-library-test-support'

const PROJECT_ID = 'drafthouse'
const SCOPE = 'pack:sample-pack@1.0.0'
const FLOOR_HASH = 'b0'.repeat(32)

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
  // The page address is read one time per page, so each test loads its own copy of the modules.
  vi.resetModules()
  const { AssetProviders } = await import('./asset-providers')
  const { createTestPorts, openOrThrow, workspaceRequest } =
    await import('../session/handle/handle-test-kit')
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
