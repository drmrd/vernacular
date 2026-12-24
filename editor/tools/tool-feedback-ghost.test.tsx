import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { ActiveToolProvider } from './active-tool-provider'
import { useActiveTool } from './active-tool-context'
import { useArmTool, useToolFeedback, type ToolGhost } from './tool-feedback-context'
import { ToolFeedbackProvider } from './tool-feedback-provider'

const MARK: readonly [Point, Point] = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
]
const CANDIDATE: Point = { x: 1500, y: 0 }
const MOVED_CANDIDATE: Point = { x: 1600, y: 0 }
const GHOST: ToolGhost = {
  shapes: [
    {
      points: [
        { x: 900, y: 0 },
        { x: 2100, y: 0 },
        { x: 2100, y: -280 },
        { x: 900, y: -280 },
      ],
      closed: true,
    },
  ],
  prisms: [],
  snapped: true,
}
const OTHER_GHOST: ToolGhost = { ...GHOST, snapped: false }

function Providers({ children }: { readonly children: ReactNode }) {
  return (
    <ActiveToolProvider initialTool="place-steps">
      <ToolFeedbackProvider>{children}</ToolFeedbackProvider>
    </ActiveToolProvider>
  )
}

function renderInsideProvider() {
  return renderHook(
    () => ({ tool: useActiveTool(), feedback: useToolFeedback(), arm: useArmTool() }),
    { wrapper: Providers },
  )
}

describe('the ghost of the tool feedback', () => {
  it('shows the ghost a tool moves in, and keeps the marks, the notice, and the announcement', () => {
    const { result } = renderInsideProvider()
    act(() =>
      result.current.feedback.show({ marks: [MARK], notice: 'No room', announcement: 'Armed' }),
    )

    act(() => result.current.feedback.moveGhost(GHOST))

    expect(result.current.feedback.feedback).toEqual({
      marks: [MARK],
      notice: 'No room',
      announcement: 'Armed',
      ghost: GHOST,
    })
  })

  it('does not raise the attempt count when the ghost moves, so nothing is spoken again', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.show({ announcement: 'Armed' }))
    const before = result.current.feedback.attempt

    act(() => result.current.feedback.moveGhost(GHOST))
    act(() => result.current.feedback.moveGhost(OTHER_GHOST))

    expect(result.current.feedback.attempt).toBe(before)
    expect(result.current.feedback.feedback.ghost).toBe(OTHER_GHOST)
  })

  it('moves the candidate along with the ghost when given one, and keeps the candidate otherwise', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.show({ candidate: CANDIDATE }))

    act(() => result.current.feedback.moveGhost(GHOST))
    expect(result.current.feedback.feedback.candidate).toEqual(CANDIDATE)

    act(() => result.current.feedback.moveGhost(GHOST, MOVED_CANDIDATE))
    expect(result.current.feedback.feedback.candidate).toEqual(MOVED_CANDIDATE)
    expect(result.current.feedback.feedback.ghost).toBe(GHOST)
  })

  it('removes the ghost and keeps the marks when the ghost is set to undefined', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.show({ marks: [MARK], ghost: GHOST }))

    act(() => result.current.feedback.moveGhost(undefined))

    expect(result.current.feedback.feedback).toEqual({ marks: [MARK] })
  })

  it('removes the ghost when the tool clears its feedback', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.show({ marks: [MARK] }))
    act(() => result.current.feedback.moveGhost(GHOST))

    act(() => result.current.feedback.clear())

    expect(result.current.feedback.feedback).toEqual({})
  })

  it('removes the ghost when the active tool changes', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.feedback.moveGhost(GHOST))

    act(() => result.current.tool.setTool('select'))

    expect(result.current.feedback.feedback).toEqual({})
  })
})

describe('arming a tool with its first feedback', () => {
  it('arms the tool and shows the feedback in one update, so the change of tool does not empty it', () => {
    const { result } = renderInsideProvider()
    act(() => result.current.tool.setTool('select'))
    const feedback = { marks: [MARK], ghost: GHOST, announcement: 'Armed' }

    act(() => result.current.arm('place-steps', feedback))

    expect(result.current.tool.tool).toBe('place-steps')
    expect(result.current.feedback.feedback).toEqual(feedback)
  })

  it('does nothing outside a provider', () => {
    const { result } = renderHook(() => useArmTool())

    expect(() => act(() => result.current('place-steps', { announcement: 'Armed' }))).not.toThrow()
  })
})
