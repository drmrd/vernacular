import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { renameFloor } from '../../core'
import { renderLiveEdit, WALL_START, wallStart } from './use-live-edit-test-support'

afterEach(cleanup)

const FIRST_X = 100
const SECOND_X = 300
const NEW_NAME = 'Main floor'

describe('a live edit that another write has ended', () => {
  it('starts a new edit at the apply after the session has undone the edit', () => {
    const { session, moveBy, apply, commit } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    act(() => void session.undo())

    const outcome = apply(moveBy(SECOND_X))

    expect(outcome.status).toBe('applied')
    expect(wallStart(session.getProject()).x).toBe(SECOND_X)
    expect(wallStart(session.getCommittedProject())).toEqual(WALL_START)
    commit()
    session.undo()
    expect(wallStart(session.getProject())).toEqual(WALL_START)
  })

  it('applies the next value on top of what the ended edit left, as its own step', () => {
    const { session, floorId, moveBy, apply, commit } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    act(() => void session.dispatch(renameFloor(floorId, NEW_NAME)))

    apply(moveBy(SECOND_X))
    commit()

    expect(wallStart(session.getProject()).x).toBe(FIRST_X + SECOND_X)
    session.undo()
    expect(wallStart(session.getProject()).x).toBe(FIRST_X)
    expect(session.getProject().floors[0]!.name).toBe(NEW_NAME)
  })

  it('leaves the step of the ended edit in place on cancel', () => {
    const { session, floorId, moveBy, apply, cancel } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    act(() => void session.dispatch(renameFloor(floorId, NEW_NAME)))

    cancel()

    expect(wallStart(session.getCommittedProject()).x).toBe(FIRST_X)
    expect(session.getProject().floors[0]!.name).toBe(NEW_NAME)
  })
})

describe('a commit of a live edit with nothing open', () => {
  it('is unchanged before any value was applied', () => {
    const { session, commit } = renderLiveEdit()

    expect(commit()).toEqual({ status: 'unchanged' })
    expect(session.canUndo()).toBe(false)
  })

  it('is unchanged after another write has ended the edit', () => {
    const { session, floorId, moveBy, apply, commit } = renderLiveEdit()
    apply(moveBy(FIRST_X))
    act(() => void session.dispatch(renameFloor(floorId, NEW_NAME)))

    expect(commit()).toEqual({ status: 'unchanged' })
    session.undo()
    session.undo()
    expect(session.canUndo()).toBe(false)
  })
})
