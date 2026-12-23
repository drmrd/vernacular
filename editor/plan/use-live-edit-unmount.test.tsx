import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renderLiveEdit, WALL_START, wallStart } from './use-live-edit-test-support'

afterEach(cleanup)

const FIRST_X = 100
const SECOND_X = 300

describe('a live edit whose field owner unmounts', () => {
  it('commits the value it holds as one undo step', () => {
    const { session, view, moveBy, apply } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    apply(moveBy(SECOND_X))

    act(() => view.unmount())

    expect(wallStart(session.getCommittedProject()).x).toBe(SECOND_X)
    session.undo()
    expect(wallStart(session.getProject())).toEqual(WALL_START)
    expect(session.canUndo()).toBe(false)
  })

  it('adds no step after the last edit was committed', () => {
    const { session, view, moveBy, apply, commit } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    commit()

    act(() => view.unmount())

    session.undo()
    expect(session.canUndo()).toBe(false)
  })

  it('keeps nothing of an edit that was cancelled', () => {
    const { session, view, moveBy, apply, cancel } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    cancel()

    act(() => view.unmount())

    expect(wallStart(session.getProject())).toEqual(WALL_START)
    expect(session.canUndo()).toBe(false)
  })
})
