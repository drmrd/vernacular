import { cleanup, render, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ClipboardProvider, createClipboardStore, useClipboard, type ClipboardStore } from '..'

afterEach(cleanup)

/** A caller of the hook, which notes the store that each of its renders got. */
function Caller({ seen }: { seen: ClipboardStore[] }): null {
  seen.push(useClipboard())
  return null
}

describe('the clipboard under a provider', () => {
  it('gives each caller the store that the provider was handed', () => {
    const store = createClipboardStore()
    const seen: ClipboardStore[] = []

    render(
      <ClipboardProvider store={store}>
        <Caller seen={seen} />
        <Caller seen={seen} />
      </ClipboardProvider>,
    )

    expect(seen.length).toBeGreaterThanOrEqual(2)
    expect(new Set(seen)).toEqual(new Set([store]))
  })

  it('keeps one store of its own while a caller goes and another comes', () => {
    const seen: ClipboardStore[] = []
    const callerNamed = (name: string) => (
      <ClipboardProvider>
        <Caller key={name} seen={seen} />
      </ClipboardProvider>
    )

    const { rerender } = render(callerNamed('first'))
    rerender(callerNamed('second'))

    expect(seen.length).toBeGreaterThanOrEqual(2)
    expect(new Set(seen).size).toBe(1)
  })
})

describe('the clipboard without a provider', () => {
  it('gives a caller the same store at each render', () => {
    const { result, rerender } = renderHook(() => useClipboard())
    const first = result.current

    rerender()

    expect(first.read()).toBeUndefined()
    expect(result.current).toBe(first)
  })
})
