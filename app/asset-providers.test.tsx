import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { useSurfaceTextureOverrides } from '../bridge/react/surface-texture-overrides'
import type { DocumentHandle } from '../session'
import { createTestPorts, openOrThrow, workspaceRequest } from '../session/handle/handle-test-kit'
import { AssetProviders } from './asset-providers'
import { assetLibraryModule } from './asset-library-test-support'
import { FAILED_ID as PROJECT_ID, plantProject } from './app-test-support'
import { SURFACE_TEXTURES_PARAM } from './surface-texture-overrides'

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

function FloorTextureScope() {
  const roles = useSurfaceTextureOverrides()
  return <p>{roles?.floor?.scope ?? 'no floor texture'}</p>
}

async function renderProvidersAt(search: string) {
  window.history.replaceState(null, '', `/${search}`)
  const ports = createTestPorts({ durable: true })
  await plantProject(ports, PROJECT_ID, 'Drafthouse')
  const handle = await openOrThrow(ports, workspaceRequest(PROJECT_ID))
  handles.push(handle)
  const { createAssetLibrary } = await assetLibraryModule(() => Promise.resolve([]))
  render(
    <AssetProviders handle={handle} library={createAssetLibrary()}>
      <FloorTextureScope />
    </AssetProviders>,
  )
}

describe('AssetProviders', () => {
  it('gives its children the surface textures that the page address asks for', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const value = encodeURIComponent(`floor:${SCOPE}#${FLOOR_HASH}`)

    await renderProvidersAt(`?${SURFACE_TEXTURES_PARAM}=${value}`)

    expect(screen.getByText(SCOPE)).toBeTruthy()
  })

  it('gives its children no surface textures when the page address asks for none', async () => {
    await renderProvidersAt('')

    expect(screen.getByText('no floor texture')).toBeTruthy()
  })
})
