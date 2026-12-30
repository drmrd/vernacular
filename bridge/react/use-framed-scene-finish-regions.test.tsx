import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { updateFinishRegion } from '../../core'
import { bandPart, fromBottom } from '../../core/scene/finish-region-covers-test-support'
import { topOfColor } from '../../engine/testing'
import { BAND_HEX, REGION_ID, addWainscot } from './finish-region-scene-test-support'
import { useFramedScene } from './use-framed-scene'
import { framedSceneEnvironment } from './use-framed-scene-test-support'

vi.mock('./use-ground-texture', () => ({
  useGroundTexture: () => ({ status: 'failed' }),
}))

afterEach(cleanup)

describe('the framed scene hook with finish regions', () => {
  it('draws a changed region, and the first picture again on undo', () => {
    const { session, wrapper } = framedSceneEnvironment()
    addWainscot(session)
    const { result } = renderHook(() => useFramedScene(), { wrapper })
    const first = result.current.framed
    expect(topOfColor(first.root, BAND_HEX)).toBe(900)

    const raised = { parts: [bandPart({ top: fromBottom(1000) })] }
    act(() => session.dispatch(updateFinishRegion(REGION_ID, raised)))

    expect(result.current.framed).not.toBe(first)
    expect(topOfColor(result.current.framed.root, BAND_HEX)).toBe(1000)

    act(() => session.undo())

    expect(topOfColor(result.current.framed.root, BAND_HEX)).toBe(900)
  })
})
