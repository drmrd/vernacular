import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from '../../core'
import { createEditorSession } from '../../session/testing'
import { stairPlacementCommand } from './place-stair'

const WORLD = { x: 1000, y: 2000 }

/** An invented plan of two floors, listed from the top down. */
function twoFloorSession() {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Upper', { id: 'upper', elevation: 2700 }),
    createFloor('Ground', { id: 'ground', elevation: 0 }),
  ]
  return createEditorSession(project)
}

describe('a stair from the Stair tool', () => {
  it('is one that the project takes when a floor lies above the active floor', () => {
    const session = twoFloorSession()

    session.dispatch(stairPlacementCommand(session.getProject().floors, 'ground', WORLD)!)

    expect(session.getProject().stairs.map((stair) => stair.connection)).toEqual([
      { fromFloorId: 'ground', toFloorId: 'upper' },
    ])
  })

  it('is not built on the highest floor, where the project would refuse it', () => {
    const { floors } = twoFloorSession().getProject()

    expect(stairPlacementCommand(floors, 'upper', WORLD)).toBeNull()
  })
})
