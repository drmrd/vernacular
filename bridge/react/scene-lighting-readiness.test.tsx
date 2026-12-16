import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { PLAN_DOWN, qualitySettingsFor } from '../../core'
import { SceneLighting } from './scene-lighting'

// What the next provider's whenReady hands back; it resolves at once unless a case replaces it.
const collaborators = vi.hoisted(() => ({
  whenReady: (): Promise<void> => Promise.resolve(),
  invalidate: vi.fn(),
}))

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: { scene: object; gl: object; invalidate: () => void }) => unknown) =>
    select({ scene: {}, gl: {}, invalidate: collaborators.invalidate }),
}))

vi.mock('../../engine', () => ({
  applyToneMappingOperator: () => {},
  detectRenderBackend: () => 'webgpu',
  // Class exports legitimately keep their PascalCase names in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  SolarLightingProvider: class {
    apply() {}
    update() {}
    dispose() {}
    whenReady() {
      return collaborators.whenReady()
    }
  },
}))

beforeEach(() => {
  collaborators.whenReady = () => Promise.resolve()
  collaborators.invalidate.mockClear()
})

afterEach(cleanup)

function lightingWith(onReady: (() => void) | undefined, realistic = false) {
  return (
    <SceneLighting
      bounds={null}
      site={{}}
      front={PLAN_DOWN}
      realistic={realistic}
      qualitySettings={qualitySettingsFor('full')}
      onReady={onReady}
    />
  )
}

describe('SceneLighting readiness in the live view', () => {
  it('calls onReady once, only after the provider whenReady resolves', async () => {
    let resolveLighting: () => void = () => {}
    collaborators.whenReady = () =>
      new Promise<void>((resolve) => {
        resolveLighting = resolve
      })
    const onReady = vi.fn()
    render(lightingWith(onReady))
    await Promise.resolve()
    expect(onReady).not.toHaveBeenCalled()

    resolveLighting()

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
  })

  it('calls onReady again once the provider built by a style switch is ready', async () => {
    const onReady = vi.fn()
    const { rerender } = render(lightingWith(onReady))
    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))

    rerender(lightingWith(onReady, true))

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(2))
  })

  it('still calls onReady when the provider whenReady rejects, so the hold always ends', async () => {
    collaborators.whenReady = () => Promise.reject(new Error('the sky module failed to load'))
    const onReady = vi.fn()

    render(lightingWith(onReady, true))

    await waitFor(() => expect(onReady).toHaveBeenCalledTimes(1))
  })

  it('asks the idle view for a frame once the provider whenReady resolves and the sky is attached', async () => {
    let resolveLighting: () => void = () => {}
    collaborators.whenReady = () =>
      new Promise<void>((resolve) => {
        resolveLighting = resolve
      })
    render(lightingWith(vi.fn(), true))
    await Promise.resolve()
    const framesAskedBeforeSky = collaborators.invalidate.mock.calls.length

    resolveLighting()

    await waitFor(() =>
      expect(collaborators.invalidate.mock.calls.length).toBeGreaterThan(framesAskedBeforeSky),
    )
  })

  it('asks the idle view for a frame once whenReady resolves, with no onReady given', async () => {
    let resolveLighting: () => void = () => {}
    collaborators.whenReady = () =>
      new Promise<void>((resolve) => {
        resolveLighting = resolve
      })
    render(lightingWith(undefined))
    await Promise.resolve()
    const framesAskedBeforeReady = collaborators.invalidate.mock.calls.length

    resolveLighting()

    await waitFor(() =>
      expect(collaborators.invalidate.mock.calls.length).toBeGreaterThan(framesAskedBeforeReady),
    )
  })
})
