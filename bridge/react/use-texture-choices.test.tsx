import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import {
  deferredRegistry,
  MEADOW,
  pendingRegistry,
  providerFor,
  registryListing,
  rejectingRegistry,
  renderProbe,
} from './texture-listing-test-support'
import type { AssetService } from '../../session'
import { useTextureChoices } from './use-texture-choices'

afterEach(cleanup)

function renderChoices(initial: AssetService) {
  const probe = renderProbe(useTextureChoices, initial)
  return { ...probe, choices: probe.latest }
}

describe('useTextureChoices', () => {
  it('the hook gives no choices until the listing resolves, then the textures of the registry', async () => {
    const { result } = renderHook(() => useTextureChoices(), {
      wrapper: providerFor(registryListing([MEADOW])),
    })

    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current).toEqual([MEADOW]))
  })

  it('the hook resolves an empty listing to an empty list', async () => {
    const { result } = renderHook(() => useTextureChoices(), {
      wrapper: providerFor(registryListing([])),
    })

    await waitFor(() => expect(result.current).toEqual([]))
  })

  it('the hook gives no choices again while a newly given registry is still listing', async () => {
    const view = renderChoices(registryListing([MEADOW]))
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))

    view.switchTo(pendingRegistry())

    await waitFor(() => expect(view.choices()).toBeUndefined())
  })

  it('the hook ignores the listing of an old registry that resolves after the switch', async () => {
    const slow = deferredRegistry()
    const view = renderChoices(slow.registry)

    view.switchTo(pendingRegistry())
    slow.resolve([MEADOW])
    await act(async () => {
      await Promise.resolve()
    })

    expect(view.choices()).toBeUndefined()
  })

  it('switching from one registry to another and back gives no choices until the first lists again', async () => {
    const first = deferredRegistry()
    const view = renderChoices(first.registry)
    first.resolve([MEADOW])
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))

    view.switchTo(pendingRegistry())
    const again = deferredRegistry()
    view.switchTo(again.registry)

    await waitFor(() => expect(view.choices()).toBeUndefined())
    again.resolve([MEADOW])
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))
  })

  it('the hook gives no choices at any render after a new registry is given', async () => {
    const view = renderChoices(registryListing([MEADOW]))
    await waitFor(() => expect(view.choices()).toEqual([MEADOW]))
    const before = view.rendered().length

    view.switchTo(pendingRegistry())

    const afterSwitch = view.rendered().slice(before)
    expect(afterSwitch.length).toBeGreaterThan(0)
    expect(afterSwitch.every((choices) => choices === undefined)).toBe(true)
  })

  it('the hook gives no choices and no unhandled rejection when the listing rejects', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    try {
      const { result } = renderHook(() => useTextureChoices(), {
        wrapper: providerFor(rejectingRegistry()),
      })

      await act(async () => {
        await new Promise((done) => setTimeout(done, 0))
      })

      expect(result.current).toBeUndefined()
      expect(unhandled).not.toHaveBeenCalled()
    } finally {
      process.off('unhandledRejection', unhandled)
    }
  })
})
