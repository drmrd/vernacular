import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderLiveEdit, WALL_START, wallStart } from './use-live-edit-test-support'

afterEach(cleanup)

const FIRST_X = 100
const SECOND_X = 300

describe('a live edit while it is open', () => {
  it('shows an applied command in the project and keeps it out of the committed project', () => {
    const { session, moveBy, apply } = renderLiveEdit()

    const outcome = apply(moveBy(FIRST_X))

    expect(outcome.status).toBe('applied')
    expect(wallStart(session.getProject()).x).toBe(FIRST_X)
    expect(wallStart(session.getCommittedProject())).toEqual(WALL_START)
  })

  it('shows the latest command in place of the ones before it, not on top of them', () => {
    const { session, moveBy, apply } = renderLiveEdit()

    apply(moveBy(FIRST_X))
    apply(moveBy(SECOND_X))

    expect(wallStart(session.getProject()).x).toBe(SECOND_X)
  })

  it('keeps one identity from render to render', () => {
    const { view, moveBy, apply } = renderLiveEdit()
    const first = view.result.current

    apply(moveBy(FIRST_X))
    view.rerender()

    expect(view.result.current).toBe(first)
  })
})

describe('the end of a live edit', () => {
  it('makes one undo step of the whole edit, named by the description of its command', () => {
    const { session, moveBy, apply, commit } = renderLiveEdit()
    const begin = vi.spyOn(session, 'beginTransaction')
    const command = moveBy(FIRST_X)

    apply(command)
    apply(moveBy(SECOND_X))
    const outcome = commit()

    expect(begin).toHaveBeenCalledTimes(1)
    expect(begin).toHaveBeenCalledWith(command.description)
    expect(outcome.status).toBe('applied')
    expect(wallStart(session.getCommittedProject()).x).toBe(SECOND_X)
    session.undo()
    expect(wallStart(session.getProject())).toEqual(WALL_START)
    expect(session.canUndo()).toBe(false)
  })

  it('gives back the value from before the edit on cancel, with no undo step', () => {
    const { session, moveBy, apply, cancel } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    apply(moveBy(SECOND_X))

    cancel()

    expect(wallStart(session.getProject())).toEqual(WALL_START)
    expect(session.canUndo()).toBe(false)
  })

  it('starts a new edit at the apply after a commit, so two edits are two steps', () => {
    const { session, moveBy, apply, commit } = renderLiveEdit()

    apply(moveBy(FIRST_X))
    commit()
    apply(moveBy(SECOND_X))
    commit()

    expect(wallStart(session.getProject()).x).toBe(FIRST_X + SECOND_X)
    session.undo()
    expect(wallStart(session.getProject()).x).toBe(FIRST_X)
    session.undo()
    expect(wallStart(session.getProject())).toEqual(WALL_START)
  })

  it('starts a new edit at the apply after a cancel', () => {
    const { session, moveBy, apply, cancel } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    cancel()

    apply(moveBy(SECOND_X))

    expect(wallStart(session.getProject()).x).toBe(SECOND_X)
    expect(wallStart(session.getCommittedProject())).toEqual(WALL_START)
  })
})
