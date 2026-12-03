import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useArmedToolKeydown } from './keyboard-guard'

afterEach(cleanup)

function press(key: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

describe('useArmedToolKeydown', () => {
  it('listens only while armed and always calls the latest handler', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender, unmount } = renderHook(
      ({ armed, handler }) => {
        useArmedToolKeydown(armed, handler)
      },
      { initialProps: { armed: false, handler: first } },
    )

    press('a')
    expect(first).not.toHaveBeenCalled()

    rerender({ armed: true, handler: first })
    rerender({ armed: true, handler: second })
    press('b')
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)

    rerender({ armed: false, handler: second })
    press('c')
    expect(second).toHaveBeenCalledTimes(1)

    rerender({ armed: true, handler: second })
    unmount()
    press('d')
    expect(second).toHaveBeenCalledTimes(1)
  })
})
