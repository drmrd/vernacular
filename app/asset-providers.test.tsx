import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { createEmptyProject, createFloor, type Project } from '../core'
import type { DocumentHandle } from '../session'
import { assetLibraryModule } from './asset-library-test-support'
import { SURFACE_TEXTURES_PARAM } from './surface-texture-overrides'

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
  const { useSurfaceTextureOverrides } = await import('../bridge/react/surface-texture-overrides')
  const { createTestPorts, openOrThrow, workspaceRequest } =
    await import('../session/handle/handle-test-kit')
  const ports = createTestPorts({ durable: true })
  await ports.workspace.save(PROJECT_ID, drafthouse())
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  handles.push(handle)
  const { createAssetLibrary } = await assetLibraryModule(() => Promise.resolve([]))

  function FloorTextureScope() {
    const roles = useSurfaceTextureOverrides()
    return <p>{roles?.floor?.scope ?? 'no floor texture'}</p>
  }

  return () =>
    render(
      <StrictMode>
        <AssetProviders handle={handle} library={createAssetLibrary()}>
          <FloorTextureScope />
        </AssetProviders>
      </StrictMode>,
    )
}

describe('AssetProviders', () => {
  it('gives its children the surface textures that the page address asks for', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const value = encodeURIComponent(`floor:${SCOPE}#${FLOOR_HASH}`)

    const mount = await openPage(`?${SURFACE_TEXTURES_PARAM}=${value}`)
    mount()

    expect(screen.getByText(SCOPE)).toBeTruthy()
  })

  it('gives its children no surface textures when the page address asks for none', async () => {
    const mount = await openPage('')
    mount()

    expect(screen.getByText('no floor texture')).toBeTruthy()
  })

  it('prints each surface texture notice one time per page, however often it mounts', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const badEntry = `roof:${SCOPE}#${FLOOR_HASH}`
    const value = encodeURIComponent(`floor:${SCOPE}#${FLOOR_HASH},${badEntry}`)
    const mount = await openPage(`?${SURFACE_TEXTURES_PARAM}=${value}`)

    mount().unmount()
    mount()

    const printed = (text: string) => warn.mock.calls.filter(([m]) => String(m).includes(text))
    expect(printed('development-only interim path')).toHaveLength(1)
    expect(printed(badEntry)).toHaveLength(1)
    expect(screen.getByText(SCOPE)).toBeTruthy()
  })
})
