import { describe, expect, it, vi } from 'vitest'

import { createScenePlacementStore } from './scene-placement-store'
import { aPlacement, FLOATING_GHOST } from './scene-placement-test-support'

describe('createScenePlacementStore', () => {
  it('holds no placement until the editor asks the 3D pane for one', () => {
    expect(createScenePlacementStore().get()).toBeNull()
  })

  it('holds the placement that was set, with its ghost and handlers', () => {
    const store = createScenePlacementStore()
    const placement = aPlacement()

    store.set(placement)

    expect(store.get()).toBe(placement)
  })

  it('notifies subscribers once for each change of the placement', () => {
    const store = createScenePlacementStore()
    const listener = vi.fn()
    store.subscribe(listener)

    store.set(aPlacement())
    expect(listener).toHaveBeenCalledTimes(1)

    store.set(aPlacement({ ghost: FLOATING_GHOST }))
    expect(listener).toHaveBeenCalledTimes(2)

    store.set(null)
    expect(listener).toHaveBeenCalledTimes(3)
  })

  it('does not notify when the same placement is set again', () => {
    const store = createScenePlacementStore()
    const placement = aPlacement()
    store.set(placement)
    const listener = vi.fn()
    store.subscribe(listener)

    store.set(placement)

    expect(listener).not.toHaveBeenCalled()
  })

  it('does not notify when no placement is cleared again', () => {
    const store = createScenePlacementStore()
    const listener = vi.fn()
    store.subscribe(listener)

    store.set(null)

    expect(listener).not.toHaveBeenCalled()
  })

  it('lets a subscriber read the new placement from inside its notification', () => {
    const store = createScenePlacementStore()
    const placement = aPlacement()
    let seen: unknown = 'not called'
    store.subscribe(() => {
      seen = store.get()
    })

    store.set(placement)

    expect(seen).toBe(placement)
  })

  it('stops calling a subscriber that unsubscribed, and keeps calling the others', () => {
    const store = createScenePlacementStore()
    const gone = vi.fn()
    const kept = vi.fn()
    const unsubscribe = store.subscribe(gone)
    store.subscribe(kept)

    unsubscribe()
    store.set(aPlacement())

    expect(gone).not.toHaveBeenCalled()
    expect(kept).toHaveBeenCalledTimes(1)
  })
})
