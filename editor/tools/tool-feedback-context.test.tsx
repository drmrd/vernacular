import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { ActiveToolProvider } from './active-tool-provider'
import { useActiveTool } from './active-tool-context'
import { useToolFeedback } from './tool-feedback-context'
import { ToolFeedbackProvider } from './tool-feedback-provider'

function Providers({ children }: { readonly children: ReactNode }) {
  return (
    <ActiveToolProvider>
      <ToolFeedbackProvider>{children}</ToolFeedbackProvider>
    </ActiveToolProvider>
  )
}

function renderInsideProvider() {
  return renderHook(() => ({ tool: useActiveTool(), feedback: useToolFeedback() }), {
    wrapper: Providers,
  })
}

describe('useToolFeedback inside a provider', () => {
  it('starts with empty feedback', () => {
    const { result } = renderInsideProvider()

    expect(result.current.feedback.feedback).toEqual({})
  })

  it('holds what a tool shows', () => {
    const { result } = renderInsideProvider()

    act(() => result.current.feedback.show({ notice: 'No room for a stamp' }))

    expect(result.current.feedback.feedback).toEqual({ notice: 'No room for a stamp' })
  })

  it('replaces the earlier feedback instead of merging into it', () => {
    const { result } = renderInsideProvider()
    act(() =>
      result.current.feedback.show({ notice: 'No room for a stamp', candidate: { x: 1, y: 2 } }),
    )

    act(() => result.current.feedback.show({ announcement: 'Stamped' }))

    expect(result.current.feedback.feedback).toEqual({ announcement: 'Stamped' })
  })

  it('counts each call to show, including a repeat of the same feedback', () => {
    const { result } = renderInsideProvider()
    const before = result.current.feedback.attempt

    act(() => result.current.feedback.show({ announcement: 'Stamped' }))
    const afterFirst = result.current.feedback.attempt
    act(() => result.current.feedback.show({ announcement: 'Stamped' }))

    expect(afterFirst).toBe(before + 1)
    expect(result.current.feedback.attempt).toBe(before + 2)
  })

  it('puts back a sentence that a change just ended, and does not count it as a new one', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.show({ notice: 'No room for a stamp' }))
    const counted = result.current.feedback.attempt

    act(() => {
      result.current.feedback.clear()
      result.current.feedback.showOnce({ notice: 'No room for a stamp' })
    })

    expect(result.current.feedback.feedback).toEqual({ notice: 'No room for a stamp' })
    expect(result.current.feedback.attempt).toBe(counted)
  })

  it('empties the feedback when the tool clears it', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.show({ announcement: 'Stamped', outline: [{ x: 0, y: 0 }] }))

    act(() => result.current.feedback.clear())

    expect(result.current.feedback.feedback).toEqual({})
  })

  it('empties the feedback when the active tool changes', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.tool.setTool('stamp'))
    act(() => result.current.feedback.show({ notice: 'No room for a stamp' }))

    act(() => result.current.tool.setTool('select'))

    expect(result.current.feedback.feedback).toEqual({})
  })

  it('keeps the feedback while the same tool stays active', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.tool.setTool('stamp'))
    act(() => result.current.feedback.show({ notice: 'No room for a stamp' }))

    act(() => result.current.tool.setTool('stamp'))

    expect(result.current.feedback.feedback).toEqual({ notice: 'No room for a stamp' })
  })
})

describe('useToolFeedback outside a provider', () => {
  it('returns empty feedback and no attempts', () => {
    const { result } = renderHook(() => useToolFeedback())

    expect(result.current.feedback).toEqual({})
    expect(result.current.attempt).toBe(0)
  })

  it('does nothing, and does not throw, when a tool shows or clears feedback', () => {
    const { result } = renderHook(() => useToolFeedback())

    act(() => {
      result.current.show({ notice: 'No room for a stamp' })
      result.current.showOnce({ notice: 'No room for a stamp' })
      result.current.clear()
    })

    expect(result.current.feedback).toEqual({})
    expect(result.current.attempt).toBe(0)
  })
})
