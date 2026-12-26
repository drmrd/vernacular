import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createSelectionStore } from '../../bridge'
import { useAuthoringWithWallRun } from './wall-drawing-test-support'
import {
  A,
  B,
  C,
  D,
  E,
  GROUND,
  P,
  Q,
  mountWallRun,
  sessionWithFloors,
} from './wall-run-test-support'

afterEach(cleanup)

function runThroughAbc() {
  const run = mountWallRun()
  run.click(A, B, C)
  return run
}

describe('a wall run after undo and redo', () => {
  it('stands at the corner beneath the undone wall and draws on from there', () => {
    const run = runThroughAbc()

    run.undo()
    expect(run.standsAt()).toBe('B')
    run.click(D)

    expect(run.walls()).toEqual(['A-B', 'B-D'])
  })

  it('stands at its first corner once every wall is undone', () => {
    const run = runThroughAbc()

    run.undo(2)
    expect(run.standsAt()).toBe('A')
    run.click(D)

    expect(run.walls()).toEqual(['A-D'])
  })

  it('draws on from the corner that a redo brought back', () => {
    const run = runThroughAbc()

    run.undo()
    run.redo()
    run.click(D)

    expect(run.walls()).toEqual(['A-B', 'B-C', 'C-D'])
  })

  it('takes a redone wall back with Backspace', () => {
    const run = runThroughAbc()
    run.undo()
    run.redo()

    run.backspace()

    expect(run.walls()).toEqual(['A-B'])
    expect(run.standsAt()).toBe('B')
  })

  it('has nothing to redo after a corner drawn on from an undo', () => {
    const run = runThroughAbc()
    run.undo()
    run.click(D)

    expect(run.redo()).toEqual({ status: 'unchanged' })

    expect(run.walls()).toEqual(['A-B', 'B-D'])
    expect(run.standsAt()).toBe('D')
  })

  it('takes the corners that added no wall with the wall they were placed from', () => {
    const run = mountWallRun()
    run.addWall(B, C)
    run.click(A, B, C)

    run.undo()

    expect(run.walls()).toEqual(['B-C'])
    expect(run.standsAt()).toBe('A')
  })

  it('stands at the first corner after undos that reach work from before the run', () => {
    const run = mountWallRun()
    run.addWall(P, Q)
    run.click(A, B)

    run.undo(2)

    expect(run.walls()).toEqual([])
    expect(run.standsAt()).toBe('A')
  })

  it('stays at rest when the wall that closed its loop is undone', () => {
    const run = runThroughAbc()
    run.click(A)

    run.undo()

    expect(run.walls()).toEqual(['A-B', 'B-C'])
    expect(run.standsAt()).toBeUndefined()
  })
})

describe('a wall run after a command removed one of its walls', () => {
  it('goes on from its last corner while the last wall stands', () => {
    const run = mountWallRun()
    run.click(A, B, C, D)

    run.removeWall('B-C')
    run.click(E)

    expect(run.walls()).toEqual(['A-B', 'C-D', 'D-E'])
  })

  it('stands at the corner before a removed last wall, where Backspace changes nothing', () => {
    const run = runThroughAbc()
    run.removeWall('B-C')
    expect(run.standsAt()).toBe('B')
    const removal = run.session.standingStep()

    run.backspace()

    expect(run.session.standingStep()).toBe(removal)
    expect(run.walls()).toEqual(['A-B'])
    expect(run.standsAt()).toBe('B')
  })

  it('gets the removed last wall and its corner back with an undo', () => {
    const run = runThroughAbc()
    run.removeWall('B-C')
    run.backspace()

    run.undo()

    expect(run.walls()).toEqual(['A-B', 'B-C'])
    expect(run.standsAt()).toBe('C')
  })
})

function pressKey(key: string): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key }))
  })
}

describe('the keyboard candidate of a wall run after an undo', () => {
  it('stands on the live corner, so that Enter there ends the run', () => {
    const session = sessionWithFloors()
    const selection = createSelectionStore()
    const { result } = renderHook(() =>
      useAuthoringWithWallRun({ session, selection, tool: 'draw-wall', activeFloorId: GROUND }),
    )
    for (const key of ['Enter', 'ArrowRight', 'Enter', 'ArrowRight', 'Enter']) pressKey(key)

    act(() => void session.undo())
    expect(result.current.candidate).toEqual({ x: 100, y: 0 })
    pressKey('Enter')

    expect(result.current.announcement).toMatch(/finish|done|complete|end/i)
    expect(session.getProject().floors[0]!.walls).toHaveLength(1)
  })
})
