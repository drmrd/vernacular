import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, cleanup } from '@testing-library/react'
import type { ReactNode } from 'react'
import type { SurfaceTextureRoleMap } from '../../core'
import type { AssetService } from '../../session'
import { Mesh } from '../../engine/testing'
import type { Object3D } from '../../engine/testing'
import { AssetRegistryProvider } from './asset-registry-context'
import { SurfaceTextureOverridesProvider } from './surface-texture-overrides'
import { useFramedScene } from './use-framed-scene'
import { framedSceneEnvironment } from './use-framed-scene-test-support'
import {
  noTextures,
  reference,
  settleTextureLoad,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'

// The lawn texture is kept out, so the only image a scene can draw is a surface override.
vi.mock('./use-ground-grass', () => ({ useGroundGrass: () => ({ status: 'failed' }) }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const registry: AssetService = {
  ...source,
  list: async () => [],
  catalog: async () => [],
  ...noTextures,
  thumbnail: async () => undefined,
}

function overrideWrapper(roles: SurfaceTextureRoleMap | undefined) {
  const env = framedSceneEnvironment()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AssetRegistryProvider registry={registry}>
      <SurfaceTextureOverridesProvider roles={roles}>
        {env.wrapper({ children })}
      </SurfaceTextureOverridesProvider>
    </AssetRegistryProvider>
  )
  return { env, wrapper }
}

function drawsAnImage(root: Object3D): boolean {
  let drawn = false
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    if (materials.some((material) => (material as { map?: unknown }).map)) drawn = true
  })
  return drawn
}

describe('the framed scene hook with a surface texture override', () => {
  it.each(['exterior', 'interior', 'floor', 'ceiling'] as const)(
    'rebuilds the scene with the drawn image once the %s override is ready',
    async (role) => {
      stubImageDecoding()
      const { wrapper } = overrideWrapper({ [role]: reference })

      const { result } = renderHook(() => useFramedScene(), { wrapper })
      const tinted = result.current.framed

      expect(result.current.surfaceTextures).toBe('loading')
      expect(drawsAnImage(tinted.root)).toBe(false)
      await settleTextureLoad()

      expect(result.current.surfaceTextures).toBe('ready')
      expect(result.current.framed).not.toBe(tinted)
      expect(drawsAnImage(result.current.framed.root)).toBe(true)
    },
  )

  it('draws an override without dispatching a command', async () => {
    stubImageDecoding()
    const { env, wrapper } = overrideWrapper({ exterior: reference })
    const paintBefore = env.session.getProject().paint

    renderHook(() => useFramedScene(), { wrapper })
    await settleTextureLoad()

    expect(env.session.canUndo()).toBe(false)
    expect(env.session.getProject().paint).toBe(paintBefore)
  })

  it('with no override the scene is built as before', async () => {
    const decoded = stubImageDecoding()
    const env = framedSceneEnvironment()

    const { result } = renderHook(() => useFramedScene(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <AssetRegistryProvider registry={registry}>
          {env.wrapper({ children })}
        </AssetRegistryProvider>
      ),
    })
    await settleTextureLoad()

    expect(result.current.surfaceTextures).toBe('none')
    expect(decoded).toHaveLength(0)
    expect(drawsAnImage(result.current.framed.root)).toBe(false)
  })
})
