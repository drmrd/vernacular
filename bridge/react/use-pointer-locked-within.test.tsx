import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { holdPointerLock, releasePointerLock } from './scene-placement-test-support'
import { usePointerLockedWithin } from './use-pointer-locked-within'

afterEach(() => {
  cleanup()
  releasePointerLock()
})

/** A pane with its canvas inside it, neither of them holding the pointer. */
function paneWithCanvas() {
  const pane = document.createElement('div')
  const canvas = document.createElement('canvas')
  pane.append(canvas)
  return { pane, canvas }
}

function watch(element: Element | null) {
  return renderHook(() => usePointerLockedWithin(element))
}

describe('usePointerLockedWithin', () => {
  it('reports no lock while the document holds none', () => {
    const { result } = watch(paneWithCanvas().canvas)

    expect(result.current).toBe(false)
  })

  it('reports the lock once the element itself holds the pointer', () => {
    const { canvas } = paneWithCanvas()
    const { result } = watch(canvas)

    holdPointerLock(canvas)

    expect(result.current).toBe(true)
  })

  it('reports the lock once something inside the element holds the pointer', () => {
    const { pane, canvas } = paneWithCanvas()
    const { result } = watch(pane)

    holdPointerLock(canvas)

    expect(result.current).toBe(true)
  })

  it('reports a lock that was already held when it started watching', () => {
    const { canvas } = paneWithCanvas()
    holdPointerLock(canvas)

    const { result } = watch(canvas)

    expect(result.current).toBe(true)
  })

  it('reports no lock while something outside the element holds the pointer', () => {
    const { result } = watch(paneWithCanvas().pane)

    holdPointerLock(paneWithCanvas().canvas)

    expect(result.current).toBe(false)
  })

  it('reports no lock again once the pointer is freed', () => {
    const { canvas } = paneWithCanvas()
    const { result } = watch(canvas)
    holdPointerLock(canvas)

    releasePointerLock()

    expect(result.current).toBe(false)
  })

  it('reports no lock for no element, even while something holds the pointer', () => {
    const { result } = watch(null)

    holdPointerLock(paneWithCanvas().canvas)

    expect(result.current).toBe(false)
  })
})
