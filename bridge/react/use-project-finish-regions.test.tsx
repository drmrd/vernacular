import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { addWainscot } from './finish-region-scene-test-support'
import { framedSceneEnvironment } from './use-framed-scene-test-support'
import { useProjectFinishRegions } from './use-project-finish-regions'

afterEach(cleanup)

function regionsOnScreen() {
  const environment = framedSceneEnvironment()
  const hook = renderHook(() => useProjectFinishRegions(), { wrapper: environment.wrapper })
  return { ...environment, ...hook }
}

describe('the finish regions of the project in the view', () => {
  it('are the same empty list through a command while the project has none', () => {
    const { result, rerender, movePartitionTo } = regionsOnScreen()
    const before = result.current

    act(() => movePartitionTo(2000))
    rerender()

    expect(before).toEqual([])
    expect(result.current).toBe(before)
  })

  it('are the same list through a command that touches no region', () => {
    const { session, result, rerender, movePartitionTo } = regionsOnScreen()
    act(() => addWainscot(session))
    const before = result.current

    act(() => movePartitionTo(2000))
    rerender()

    expect(before).toEqual(session.getProject().finishRegions)
    expect(before).toHaveLength(1)
    expect(result.current).toBe(before)
  })
})
