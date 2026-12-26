import { cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { addWall } from '../../core'
import { A, B, C, D, GROUND, P, Q, X, mountWallRun } from './wall-run-test-support'

afterEach(cleanup)

function runThroughAbc() {
  const run = mountWallRun()
  run.click(A, B, C)
  return run
}

describe('Backspace takes the last wall back as a step of its own', () => {
  it('leaves nothing to redo', () => {
    const run = runThroughAbc()

    run.backspace()

    expect(run.redo()).toEqual({ status: 'unchanged' })
    expect(run.walls()).toEqual(['A-B'])
    expect(run.standsAt()).toBe('B')
  })

  it('gets the wall back with one undo and draws on from its end', () => {
    const run = runThroughAbc()
    run.backspace()

    run.undo()
    expect(run.walls()).toEqual(['A-B', 'B-C'])
    expect(run.standsAt()).toBe('C')
    run.click(D)

    expect(run.walls()).toEqual(['A-B', 'B-C', 'C-D'])
  })

  it('takes the wall away again with a redo', () => {
    const run = runThroughAbc()
    run.backspace()
    run.undo()
    expect(run.walls()).toEqual(['A-B', 'B-C'])

    run.redo()
    expect(run.standsAt()).toBe('B')
    run.click(D)

    expect(run.walls()).toEqual(['A-B', 'B-D'])
  })

  it('takes two walls back in two steps, which undo and redo one by one', () => {
    const run = runThroughAbc()
    run.backspace(2)
    expect(run.walls()).toEqual([])
    expect(run.standsAt()).toBe('A')

    run.undo()
    expect(run.walls()).toEqual(['A-B'])
    expect(run.standsAt()).toBe('B')
    run.undo()
    expect(run.walls()).toEqual(['A-B', 'B-C'])
    expect(run.standsAt()).toBe('C')
    run.redo()
    run.redo()
    expect(run.walls()).toEqual([])
    expect(run.standsAt()).toBe('A')
  })

  it('keeps each step of a corner drawn after it apart from the step that took a wall back', () => {
    const run = runThroughAbc()
    run.backspace()
    run.click(D)
    expect(run.walls()).toEqual(['A-B', 'B-D'])

    run.undo()
    expect(run.standsAt()).toBe('B')
    run.undo()
    expect(run.walls()).toEqual(['A-B', 'B-C'])
    expect(run.standsAt()).toBe('C')
    run.redo()
    run.redo()

    expect(run.walls()).toEqual(['A-B', 'B-D'])
    expect(run.standsAt()).toBe('D')
  })

  it('takes back the last wall that an undo left, as a new change', () => {
    const run = runThroughAbc()
    run.undo()

    run.backspace()
    expect(run.walls()).toEqual([])
    expect(run.standsAt()).toBe('A')
    expect(run.redo()).toEqual({ status: 'unchanged' })
    run.undo()

    expect(run.walls()).toEqual(['A-B'])
    expect(run.standsAt()).toBe('B')
  })
})

describe('Backspace at the first corner of a wall run', () => {
  it('ends the run without a step after every wall was taken back', () => {
    const run = mountWallRun()
    run.addWall(P, Q)
    run.click(A, B)
    run.backspace()

    run.backspace()
    expect(run.standsAt()).toBeUndefined()
    expect(run.walls()).toEqual(['P-Q'])
    run.undo()

    expect(run.walls()).toEqual(['P-Q', 'A-B'])
    expect(run.standsAt()).toBeUndefined()
  })

  it('ends the run after every wall was undone and keeps what there is to redo', () => {
    const run = mountWallRun()
    run.addWall(P, Q)
    run.click(A, B)
    run.undo()

    run.backspace()
    expect(run.standsAt()).toBeUndefined()
    expect(run.walls()).toEqual(['P-Q'])

    expect(run.redo()).toMatchObject({ status: 'applied' })
    expect(run.walls()).toEqual(['P-Q', 'A-B'])
  })

  it('leaves work from before the run alone, after an undo and two presses', () => {
    const run = mountWallRun()
    run.addWall(P, Q)
    run.click(A, B, C)
    run.undo()

    run.backspace(2)

    expect(run.walls()).toEqual(['P-Q'])
    expect(run.standsAt()).toBeUndefined()
  })
})

/** A run through A, B, C with an unrelated wall added between B and C, after one Backspace. */
function backspacedPastAnUnrelatedWall() {
  const run = mountWallRun()
  run.click(A, B)
  run.addWall(P, Q)
  run.click(C)
  run.backspace()
  return run
}

describe('Backspace when something else was changed since a wall of the run', () => {
  it('changes nothing in the document or the history', () => {
    const run = backspacedPastAnUnrelatedWall()
    expect(run.walls()).toEqual(['A-B', 'P-Q'])
    const newest = run.session.standingStep()

    run.backspace()

    expect(run.session.standingStep()).toBe(newest)
    expect(run.walls()).toEqual(['A-B', 'P-Q'])
    expect(run.standsAt()).toBe('B')
  })

  it('takes the wall back again once undos have made its step the newest', () => {
    const run = backspacedPastAnUnrelatedWall()
    run.backspace()
    run.undo(3)
    expect(run.walls()).toEqual(['A-B'])

    run.backspace()

    expect(run.walls()).toEqual([])
    expect(run.standsAt()).toBe('A')
  })
})

describe('Backspace on a corner that added no wall', () => {
  it('only steps back over it, and the next one takes the wall beneath back as a step', () => {
    const run = mountWallRun()
    run.addWall(B, C)
    run.click(A, B, C)
    const newest = run.session.standingStep()

    run.backspace()
    expect(run.standsAt()).toBe('B')
    expect(run.session.standingStep()).toBe(newest)
    run.backspace()
    expect(run.walls()).toEqual(['B-C'])
    run.undo()

    expect(run.walls()).toEqual(['B-C', 'A-B'])
    expect(run.standsAt()).toBe('B')
  })

  it('keeps such a corner with the wall it was placed from, across undo and redo', () => {
    const run = mountWallRun()
    run.addWall(B, X)
    run.click(A, B, C)
    run.backspace()
    run.click(X)

    run.undo()
    expect(run.standsAt()).toBe('C')
    run.redo()
    expect(run.standsAt()).toBe('X')
  })

  it('drops such a corner once the run has drawn on without it', () => {
    const run = mountWallRun()
    run.addWall(B, X)
    run.click(A, B, C)
    run.backspace()
    run.click(X)
    run.undo()
    run.click(D)

    run.backspace(2)

    expect(run.walls()).toEqual(['B-X', 'A-B'])
    expect(run.standsAt()).toBe('B')
  })

  it('comes back to such a corner when the wall drawn on from it is taken back', () => {
    const run = mountWallRun()
    run.addWall(B, X)
    run.click(A, B, X, D)

    run.backspace()
    expect(run.walls()).toEqual(['B-X', 'A-B'])
    expect(run.standsAt()).toBe('X')
    run.undo()
    expect(run.standsAt()).toBe('D')
    run.undo()
    expect(run.standsAt()).toBe('X')
    run.backspace()

    expect(run.walls()).toEqual(['B-X', 'A-B'])
    expect(run.standsAt()).toBe('B')
  })
})

describe('Backspace on a wall that another change followed while it was placed', () => {
  it('answers that it took nothing back, and leaves the other change and the wall', () => {
    const run = mountWallRun()
    run.click(A)
    const stopListening = run.session.subscribe(() => {
      stopListening()
      run.session.dispatch(addWall(GROUND, P, Q))
    })
    run.click(B)

    const tookBack = run.backspace()

    expect(tookBack).toBe(false)
    expect(run.walls()).toEqual(['A-B', 'P-Q'])
    expect(run.standsAt()).toBe('B')
  })
})

describe('Backspace on a segment stored in parts', () => {
  it('takes every part back as one wall of the run, which one undo brings back', () => {
    const run = mountWallRun()
    run.addWall({ x: 1000, y: 0 }, { x: 2000, y: 0 })
    const standing = run.walls()
    run.click(A, B)
    const withBothParts = [...standing, 'A-(1000, 0)', '(2000, 0)-B']
    expect(run.walls()).toEqual(withBothParts)
    expect(run.standsAt()).toBe('B')

    run.backspace()
    expect(run.walls()).toEqual(standing)
    expect(run.standsAt()).toBe('A')
    run.undo()

    expect(run.walls()).toEqual(withBothParts)
    expect(run.standsAt()).toBe('B')
  })
})
