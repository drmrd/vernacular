import { describe, it, expect, afterEach, vi } from 'vitest'
import { renderHook, act, cleanup } from '@testing-library/react'

import { ROOF_KIND_ID } from '../../core'
import { builtObjects } from '../../engine/scene-view/scene-view-test-support'
import { useFramedScene } from './use-framed-scene'
import { framedSceneEnvironment } from './use-framed-scene-test-support'

vi.mock('./use-ground-texture', () => ({
  useGroundTexture: () => ({ status: 'failed' }),
}))

afterEach(cleanup)

function roofsInView(root: Parameters<typeof builtObjects>[0]) {
  return builtObjects(root).filter((object) => object.userData.element.kind === ROOF_KIND_ID)
}

describe('useFramedScene with a roof on the floor', () => {
  it('shows the roof in the whole-building view while the roof is shown', () => {
    const env = framedSceneEnvironment({ withRoof: true })
    env.sceneSession.updateSceneSession({ scope: 'building', showRoof: true })

    const { result } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })

    expect(roofsInView(result.current.framed.root).length).toBeGreaterThan(0)
  })

  it('shows no roof in the one-floor view', () => {
    const env = framedSceneEnvironment({ withRoof: true })
    env.sceneSession.updateSceneSession({ scope: 'floor', showRoof: true })

    const { result } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })

    expect(roofsInView(result.current.framed.root)).toHaveLength(0)
  })

  it('takes the roof away from the whole-building view when the roof is hidden', () => {
    const env = framedSceneEnvironment({ withRoof: true })
    env.sceneSession.updateSceneSession({ scope: 'building', showRoof: true })
    const { result } = renderHook(() => useFramedScene(), { wrapper: env.wrapper })

    act(() => env.sceneSession.updateSceneSession({ showRoof: false }))

    expect(roofsInView(result.current.framed.root)).toHaveLength(0)
  })
})
