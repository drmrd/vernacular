import { afterEach, describe, it, expect, vi } from 'vitest'
import { renderHook, cleanup } from '@testing-library/react'
import { useFurnitureKeyboard } from './use-furniture-keyboard'

afterEach(cleanup)

function dispatchWindowKey(key: string): void {
  window.dispatchEvent(new KeyboardEvent('keydown', { key }))
}

describe('useFurnitureKeyboard', () => {
  it('rotates the placement ghost on the R key while a chosen piece can be placed', () => {
    const rotateArmed = vi.fn()
    renderHook(() => useFurnitureKeyboard({ armed: true, rotateArmed }))

    dispatchWindowKey('r')

    expect(rotateArmed).toHaveBeenCalledTimes(1)
  })

  it('ignores the R key while no chosen piece can be placed', () => {
    const rotateArmed = vi.fn()
    renderHook(() => useFurnitureKeyboard({ armed: false, rotateArmed }))

    dispatchWindowKey('r')

    expect(rotateArmed).not.toHaveBeenCalled()
  })

  it('rotates on an uppercase R while a chosen piece can be placed', () => {
    const rotateArmed = vi.fn()
    renderHook(() => useFurnitureKeyboard({ armed: true, rotateArmed }))

    dispatchWindowKey('R')

    expect(rotateArmed).toHaveBeenCalledTimes(1)
  })

  it('ignores the R key while a form control is focused', () => {
    const rotateArmed = vi.fn()
    renderHook(() => useFurnitureKeyboard({ armed: true, rotateArmed }))

    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', bubbles: true }))
    input.remove()

    expect(rotateArmed).not.toHaveBeenCalled()
  })

  it('stops responding to the R key after the hook unmounts', () => {
    const rotateArmed = vi.fn()
    const { unmount } = renderHook(() => useFurnitureKeyboard({ armed: true, rotateArmed }))

    unmount()
    dispatchWindowKey('r')

    expect(rotateArmed).not.toHaveBeenCalled()
  })
})
