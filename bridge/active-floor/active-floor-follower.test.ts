import { describe, expect, it, vi } from 'vitest'
import { addFloor, createEmptyProject, createFloor, removeFloor, type Floor } from '../../core'
import { createEditorSession } from '../../session/testing'
import { followActiveFloor } from './active-floor-follower'
import { createActiveFloorStore } from './active-floor-store'

const STORY_MM = 3000

/** A floor named by its id, at the given count of stories above the ground. */
function floorAt(id: string, stories: number): Floor {
  return createFloor(id, { id, elevation: stories * STORY_MM })
}

/** A followed session over `floors`, listed in the given order, with `activeId` active. */
function followedHouse(floors: Floor[], activeId: string | null) {
  const project = createEmptyProject({
    name: 'Invented house',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = floors
  const session = createEditorSession(project)
  const store = createActiveFloorStore(activeId)
  const onMoved = vi.fn<(floor: Floor) => void>()
  const stop = followActiveFloor(session, store, onMoved)
  const floorIds = () => session.getProject().floors.map((floor) => floor.id)
  const remove = (floorId: string) => {
    session.dispatch(removeFloor(floorId))
    expect(floorIds()).not.toContain(floorId)
  }
  const movedTo = () => onMoved.mock.calls.map(([floor]) => floor.id)
  return { session, store, stop, floorIds, remove, movedTo }
}

describe('followActiveFloor when the active floor is removed', () => {
  it('moves to the highest floor below the removed one, whatever the list order', () => {
    const floors = [
      floorAt('attic', 2),
      floorAt('cellar', -1),
      floorAt('upper', 1),
      floorAt('ground', 0),
    ]
    const { store, remove, movedTo } = followedHouse(floors, 'upper')

    remove('upper')

    expect(store.getActiveFloorId()).toBe('ground')
    expect(movedTo()).toEqual(['ground'])
  })

  it('moves to a floor at the same elevation before one further down', () => {
    const floors = [floorAt('cellar', -1), floorAt('annex', 0), floorAt('ground', 0)]
    const { store, remove } = followedHouse(floors, 'ground')

    remove('ground')

    expect(store.getActiveFloorId()).toBe('annex')
  })

  it('takes the first in the list of two floors at the same elevation', () => {
    const floors = [floorAt('annex', 0), floorAt('ground', 0), floorAt('upper', 1)]
    const { store, remove } = followedHouse(floors, 'upper')

    remove('upper')

    expect(store.getActiveFloorId()).toBe('annex')
  })

  it('moves to the lowest floor above when the lowest floor is removed', () => {
    const floors = [floorAt('attic', 2), floorAt('ground', 0), floorAt('upper', 1)]
    const { store, remove, movedTo } = followedHouse(floors, 'ground')

    remove('ground')

    expect(store.getActiveFloorId()).toBe('upper')
    expect(movedTo()).toEqual(['upper'])
  })

  it('leaves no floor active, and reports no move, when the only floor is removed', () => {
    const { store, remove, movedTo } = followedHouse([floorAt('ground', 0)], 'ground')

    remove('ground')

    expect(store.getActiveFloorId()).toBeNull()
    expect(movedTo()).toEqual([])
  })
})

describe('followActiveFloor through other changes', () => {
  it('activates the first floor of a project that had none, and reports no move', () => {
    const { session, store, floorIds, movedTo } = followedHouse([], null)

    session.dispatch(addFloor('Ground'))

    expect(store.getActiveFloorId()).toBe(floorIds()[0])
    expect(movedTo()).toEqual([])
  })

  it('stays on the shown floor when a redo brings the removed floor back', () => {
    const { session, store, floorIds, movedTo } = followedHouse([floorAt('ground', 0)], 'ground')
    session.dispatch(addFloor('Upper', { id: 'upper', elevation: STORY_MM }))
    store.setActiveFloorId('upper')
    session.undo()

    session.redo()

    expect(floorIds()).toEqual(['ground', 'upper'])
    expect(store.getActiveFloorId()).toBe('ground')
    expect(movedTo()).toEqual(['ground'])
  })

  it('follows no change after it is unsubscribed', () => {
    const floors = [floorAt('ground', 0), floorAt('upper', 1)]
    const { store, stop, remove, movedTo } = followedHouse(floors, 'upper')

    stop()
    remove('upper')

    expect(store.getActiveFloorId()).toBe('upper')
    expect(movedTo()).toEqual([])
  })
})
