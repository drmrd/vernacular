import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { renderEditorWithRegisteredTool } from './registered-tool-test-support'
import type { ToolEntry } from './tool-entry'
import { useToolFeedback, type ToolFeedback } from './tool-feedback-context'

const ANNOTATE_ORDER = 5

const STAMP_OUTLINE: readonly Point[] = [
  { x: 0, y: 0 },
  { x: 1000, y: 0 },
  { x: 1000, y: 600 },
  { x: 0, y: 600 },
]

// A tool that exists only in this test. A press shows the feedback it was given, and a pointer move
// is counted so a test can tell that the move reached the tool.
function stampShowing(feedback: ToolFeedback, moves: { count: number } = { count: 0 }): ToolEntry {
  return {
    id: 'stamp',
    label: 'Stamp',
    cursor: 'crosshair',
    chip: { section: 'annotate', order: ANNOTATE_ORDER },
    usePointerHandlers: () => {
      const { show } = useToolFeedback()
      return {
        onPointerDown: () => show(feedback),
        onPointerMove: () => {
          moves.count += 1
        },
      }
    },
  }
}

async function armStamp(feedback: ToolFeedback, moves?: { count: number }): Promise<void> {
  renderEditorWithRegisteredTool(stampShowing(feedback, moves))
  await userEvent.click(screen.getByRole('radio', { name: 'Stamp' }))
}

function pressPlan(): void {
  fireEvent(
    screen.getByLabelText('Floor plan'),
    new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
  )
}

function liveRegion(): Element {
  const live = document.querySelector('.plan-overlay__live')
  if (live === null) throw new Error('the plan has no live region')
  return live
}

function carrier(): Element {
  const child = liveRegion().firstElementChild
  if (child === null) throw new Error('the live region holds a bare string, not a carrier element')
  return child
}

function notice(): Element | null {
  return document.querySelector('.plan-overlay__refusal')
}

describe('a registered tool that shows feedback on the plan', () => {
  it('speaks its announcement in the live region instead of the selection text', async () => {
    await armStamp({ announcement: 'Stamped' })
    expect(liveRegion()).toHaveTextContent('Selection cleared')

    pressPlan()

    expect(liveRegion()).toHaveTextContent(/^Stamped$/)
    expect(notice()).toBeNull()
  })

  it('shows its notice over the plan, hidden from assistive technology', async () => {
    await armStamp({ notice: 'No room for a stamp' })

    pressPlan()

    expect(notice()).toHaveTextContent(/^No room for a stamp$/)
    expect(notice()).toHaveAttribute('aria-hidden', 'true')
  })

  it('speaks its notice in the live region', async () => {
    await armStamp({ notice: 'No room for a stamp' })

    pressPlan()

    expect(liveRegion()).toHaveTextContent(/^No room for a stamp$/)
  })

  it('speaks the notice rather than the announcement when it shows both', async () => {
    await armStamp({ notice: 'No room for a stamp', announcement: 'Stamped' })

    pressPlan()

    expect(liveRegion()).toHaveTextContent(/^No room for a stamp$/)
    expect(notice()).toHaveTextContent(/^No room for a stamp$/)
  })

  it('replaces the element that carries the same notice when it is shown again', async () => {
    await armStamp({ notice: 'No room for a stamp' })
    pressPlan()
    const first = carrier()

    pressPlan()

    expect(carrier()).not.toBe(first)
    expect(carrier()).toHaveTextContent(/^No room for a stamp$/)
  })

  it('replaces the element that carries the same announcement when it is shown again', async () => {
    await armStamp({ announcement: 'Stamped' })
    pressPlan()
    const first = carrier()

    pressPlan()

    expect(carrier()).not.toBe(first)
    expect(carrier()).toHaveTextContent(/^Stamped$/)
  })

  it('keeps the feedback when the pointer moves over the plan', async () => {
    const moves = { count: 0 }
    await armStamp({ notice: 'No room for a stamp' }, moves)
    pressPlan()
    const first = carrier()

    fireEvent.pointerMove(screen.getByLabelText('Floor plan'), { clientX: 40, clientY: 30 })

    expect(moves.count).toBe(1)
    expect(notice()).toHaveTextContent(/^No room for a stamp$/)
    expect(liveRegion()).toHaveTextContent(/^No room for a stamp$/)
    expect(carrier()).toBe(first)
  })

  it('drops the notice and speaks the selection again once another tool is chosen', async () => {
    await armStamp({ notice: 'No room for a stamp' })
    pressPlan()
    expect(notice()).toHaveTextContent('No room for a stamp')

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expect(notice()).toBeNull()
    expect(liveRegion()).toHaveTextContent('Selection cleared')
  })

  it('drops the announcement once another tool is chosen', async () => {
    await armStamp({ announcement: 'Stamped' })
    pressPlan()
    expect(liveRegion()).toHaveTextContent('Stamped')

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expect(liveRegion()).not.toHaveTextContent('Stamped')
  })

  it('shows its outline and candidate over the plan until another tool is chosen', async () => {
    await armStamp({ outline: STAMP_OUTLINE, candidate: { x: 400, y: 250 } })
    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()

    pressPlan()

    expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    expect(screen.getByTestId('plan-authoring-candidate')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
    expect(screen.queryByTestId('plan-authoring-candidate')).toBeNull()
  })
})
