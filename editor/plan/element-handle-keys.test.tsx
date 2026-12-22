import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountRoofsWithTestHandles, SOUTH_CORNER } from './element-handles-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

// One arrow press moves a handle this far.
const STEP_MM = 100

function southCornerProxy(): HTMLElement {
  return screen.getByRole('button', { name: /^south corner of / })
}

/** A held arrow key on the proxy, as a browser sends it: the first keydown and then repeats. */
function holdArrowRight(presses: number): void {
  for (let press = 0; press < presses; press += 1) {
    fireEvent.keyDown(southCornerProxy(), { key: 'ArrowRight', repeat: press > 0 })
  }
}

function southStart(outline: readonly { id: string; start: { x: number; y: number } }[]) {
  return outline.find((edge) => edge.id === 'south')?.start
}

describe('a held arrow key whose later step the rules of the project refuse', () => {
  it('keeps the steps before it, and goes on as the same undo step, with nothing to redo', () => {
    const { session, roofOutline } = mountRoofsWithTestHandles({
      refusedFromX: SOUTH_CORNER.x + 2 * STEP_MM,
    })
    act(() => southCornerProxy().focus())

    holdArrowRight(2)
    expect(southStart(roofOutline())).toEqual({ x: SOUTH_CORNER.x + STEP_MM, y: SOUTH_CORNER.y })
    expect(session.canRedo()).toBe(false)
    fireEvent.keyDown(southCornerProxy(), { key: 'ArrowUp', repeat: true })

    expect(southStart(roofOutline())?.x).toBe(SOUTH_CORNER.x + STEP_MM)
    act(() => void session.undo())
    expect(southStart(roofOutline())).toEqual(SOUTH_CORNER)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a held arrow key run that comes back to where it began', () => {
  it('leaves the handle where it began and records no undo step', () => {
    const { session, roofOutline } = mountRoofsWithTestHandles()
    act(() => southCornerProxy().focus())

    fireEvent.keyDown(southCornerProxy(), { key: 'ArrowRight' })
    fireEvent.keyDown(southCornerProxy(), { key: 'ArrowLeft', repeat: true })

    expect(southStart(roofOutline())).toEqual(SOUTH_CORNER)
    expect(session.canUndo()).toBe(false)
  })

  it('has nothing to redo, so a redo leaves the handle where it began', () => {
    const { session, roofOutline } = mountRoofsWithTestHandles()
    act(() => southCornerProxy().focus())

    fireEvent.keyDown(southCornerProxy(), { key: 'ArrowRight' })
    fireEvent.keyDown(southCornerProxy(), { key: 'ArrowLeft', repeat: true })

    expect(session.canRedo()).toBe(false)
    act(() => void session.redo())
    expect(southStart(roofOutline())).toEqual(SOUTH_CORNER)
  })
})
