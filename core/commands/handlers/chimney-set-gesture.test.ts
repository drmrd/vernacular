import { describe, expect, it } from 'vitest'
import type { Chimney, Project } from '../../model/types'
import { setChimney } from './chimney-commands'
import { chimneyDispatcher, chimneyProject, originChimney } from '../testing/chimney-fixture'

const TURN = 'turn'
const FIRST_ANGLE = 0.5
const SECOND_ANGLE = 0.6
const QUARTER_TURN = Math.PI / 2

function rotationOf(project: Project): number {
  return (project.chimneys as Chimney[])[0]!.rotation
}

describe('merging a run of changes to the angle of one chimney stack', () => {
  it('merges two typed angles in a row, which carry no gesture', () => {
    const merged = setChimney('c1', { rotation: SECOND_ANGLE }).coalesceWith?.(
      setChimney('c1', { rotation: FIRST_ANGLE }),
    )

    expect(merged).not.toBeNull()
    expect(merged?.params).toEqual({ chimneyId: 'c1', changes: { rotation: SECOND_ANGLE } })
  })

  it('merges two turns of the same gesture, keeping the later angle', () => {
    const merged = setChimney('c1', { rotation: QUARTER_TURN * 2 }, TURN).coalesceWith?.(
      setChimney('c1', { rotation: QUARTER_TURN }, TURN),
    )

    expect(merged).not.toBeNull()
    expect(merged?.params).toMatchObject({ changes: { rotation: QUARTER_TURN * 2 } })
  })

  it('undoes three turns of the same gesture in one step', () => {
    const project = chimneyProject([originChimney('c1')])
    const dispatcher = chimneyDispatcher(project)

    for (const stops of [1, 2, 3]) {
      dispatcher.dispatch(setChimney('c1', { rotation: stops * QUARTER_TURN }, TURN))
    }
    dispatcher.undo()

    expect(rotationOf(project)).toBe(0)
    expect(dispatcher.undo()).toBe(false)
  })
})
