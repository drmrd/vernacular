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

  it('keeps one window listener when the handler changes while armed', () => {
    const handlerA = vi.fn()
    const handlerB = vi.fn()
    const add = vi.spyOn(window, 'addEventListener')
    const remove = vi.spyOn(window, 'removeEventListener')
    try {
      const { rerender } = renderHook(
        ({ handler }) => {
          useArmedToolKeydown(true, handler)
        },
        { initialProps: { handler: handlerA } },
      )
      rerender({ handler: handlerB })

      const keydownAdds = add.mock.calls.filter(([type]) => type === 'keydown')
      expect(keydownAdds).toHaveLength(1)
      expect(remove).not.toHaveBeenCalled()

      press('x')
      expect(handlerA).not.toHaveBeenCalled()
      expect(handlerB).toHaveBeenCalledTimes(1)
    } finally {
      add.mockRestore()
      remove.mockRestore()
    }
  })
})
