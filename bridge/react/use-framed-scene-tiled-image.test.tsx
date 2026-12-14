import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  assignSurfaceTreatment,
  clearSurfacePaint,
  colorFromHex,
  missingAsset,
  tiledImageTreatment,
  type SurfaceRef,
} from '../../core'
import type { AssetService } from '../../session'
import { Mesh } from '../../engine/testing'
import type { Object3D } from '../../engine/testing'
import { AssetRegistryProvider } from './asset-registry-context'
import { useFramedScene } from './use-framed-scene'
import { FLOOR_ID, framedSceneEnvironment } from './use-framed-scene-test-support'
import {
  otherReference,
  reference,
  settleTextureLoad,
  source,
  stubImageDecoding,
} from './use-ground-texture-test-support'

// The lawn texture is kept out, so the only image a scene can draw is a finish's texture.
vi.mock('./use-ground-grass', () => ({ useGroundGrass: () => ({ status: 'failed' }) }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const floor: SurfaceRef = { kind: 'floor', floorId: FLOOR_ID }
const tint = colorFromHex('#aa6644')
const finish = tiledImageTreatment(reference, { tint })

function registryOver(textureSource: AssetService | typeof source): AssetService {
  return {
    ...source,
    ...textureSource,
    list: async () => [],
    catalog: async () => [],
    textures: async () => [],
    thumbnail: async () => undefined,
  }
}

function environment(textureSource: typeof source = source) {
  const env = framedSceneEnvironment()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AssetRegistryProvider registry={registryOver(textureSource)}>
      {env.wrapper({ children })}
    </AssetRegistryProvider>
  )
  return { env, wrapper }
}

function materialsOf(root: Object3D): { map?: unknown; color?: { getHexString(): string } }[] {
  const found: { map?: unknown; color?: { getHexString(): string } }[] = []
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    found.push(...(Array.isArray(object.material) ? object.material : [object.material]))
  })
  return found
}

const drawsAnImage = (root: Object3D) => materialsOf(root).some((material) => material.map)
const drawsTheTint = (root: Object3D) =>
  materialsOf(root).some((material) => material.color?.getHexString() === 'aa6644')

describe('the framed scene hook with a tiled-image finish', () => {
  it('a tiled-image finish draws its image once the texture is ready', async () => {
    stubImageDecoding()
    const { env, wrapper } = environment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })

    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    await settleTextureLoad()

    expect(result.current.surfaceTextures).toBe('ready')
    expect(drawsAnImage(result.current.framed.root)).toBe(true)
  })

  it('while the texture loads the surface draws its tint', async () => {
    stubImageDecoding()
    const { env, wrapper } = environment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })

    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))

    expect(result.current.surfaceTextures).toBe('loading')
    expect(drawsAnImage(result.current.framed.root)).toBe(false)
    expect(drawsTheTint(result.current.framed.root)).toBe(true)
    await settleTextureLoad()
    expect(drawsAnImage(result.current.framed.root)).toBe(true)
  })

  it('a texture that fails to decode leaves the tint and the scene still builds', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => {
        throw new Error('not an image')
      }),
    )
    const { env, wrapper } = environment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })

    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    await settleTextureLoad()

    expect(result.current.surfaceTextures).toBe('failed')
    expect(drawsAnImage(result.current.framed.root)).toBe(false)
    expect(drawsTheTint(result.current.framed.root)).toBe(true)
  })

  it('a texture that no source holds leaves the tint', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    stubImageDecoding()
    const { env, wrapper } = environment({
      ...source,
      resolve: async (asset) => missingAsset(asset),
    })
    const { result } = renderHook(() => useFramedScene(), { wrapper })

    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    await settleTextureLoad()

    expect(result.current.surfaceTextures).toBe('failed')
    expect(drawsAnImage(result.current.framed.root)).toBe(false)
    expect(drawsTheTint(result.current.framed.root)).toBe(true)
  })

  it('changing a surface from one texture to another keeps the old one open until the new scene is attached', async () => {
    const decoded = stubImageDecoding()
    const { env, wrapper } = environment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })
    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    await settleTextureLoad()
    let detach = () => {}
    act(() => {
      detach = result.current.onSceneAttached(result.current.framed)
    })
    expect(decoded).toHaveLength(1)

    act(() =>
      env.session.dispatch(
        assignSurfaceTreatment(floor, tiledImageTreatment(otherReference, { tint })),
      ),
    )
    await settleTextureLoad()

    expect(decoded).toHaveLength(2)
    expect(decoded[0]?.close).not.toHaveBeenCalled()
    detach()
    act(() => {
      result.current.onSceneAttached(result.current.framed)
    })
    expect(decoded[0]?.close).toHaveBeenCalledTimes(1)
    expect(decoded[1]?.close).not.toHaveBeenCalled()
  })

  it('with no image finish the scene decodes nothing and draws no image', async () => {
    const decoded = stubImageDecoding()
    const { wrapper } = environment()

    const { result } = renderHook(() => useFramedScene(), { wrapper })
    await settleTextureLoad()

    expect(result.current.surfaceTextures).toBe('none')
    expect(decoded).toHaveLength(0)
    expect(drawsAnImage(result.current.framed.root)).toBe(false)
  })

  it('removing the finish returns the surface to its unpainted material', async () => {
    stubImageDecoding()
    const { env, wrapper } = environment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })
    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    await settleTextureLoad()

    act(() => env.session.dispatch(clearSurfacePaint(floor)))
    await settleTextureLoad()

    expect(result.current.surfaceTextures).toBe('none')
    expect(drawsAnImage(result.current.framed.root)).toBe(false)
    expect(drawsTheTint(result.current.framed.root)).toBe(false)
  })

  it('undo of an assignment returns the surface to what it drew before', async () => {
    stubImageDecoding()
    const { env, wrapper } = environment()
    const { result } = renderHook(() => useFramedScene(), { wrapper })
    act(() => env.session.dispatch(assignSurfaceTreatment(floor, finish)))
    await settleTextureLoad()
    expect(drawsAnImage(result.current.framed.root)).toBe(true)

    act(() => env.session.undo())
    await settleTextureLoad()

    expect(drawsAnImage(result.current.framed.root)).toBe(false)
  })
})
