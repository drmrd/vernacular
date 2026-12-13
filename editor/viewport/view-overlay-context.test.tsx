import { describe, it, expect, afterEach } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import { ViewOverlayProvider, useViewOverlay } from './view-overlay-context'

function renderOverlay() {
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(ViewOverlayProvider, null, children)
  return renderHook(() => useViewOverlay(), { wrapper })
}

describe('the roof lines view state', () => {
  afterEach(cleanup)

  it('starts shown', () => {
    const { result } = renderOverlay()

    expect(result.current.showRoofLines).toBe(true)
  })

  it('flips with toggleRoofLines and flips back on a second toggle', () => {
    const { result } = renderOverlay()

    act(() => result.current.toggleRoofLines())
    expect(result.current.showRoofLines).toBe(false)

    act(() => result.current.toggleRoofLines())
    expect(result.current.showRoofLines).toBe(true)
  })

  it('leaves the grid and dimension flags as they were', () => {
    const { result } = renderOverlay()

    act(() => result.current.toggleRoofLines())

    expect(result.current.showGrid).toBe(true)
    expect(result.current.showDimensions).toBe(true)
  })
})
