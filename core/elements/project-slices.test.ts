import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Floor } from '../model/types'
import { deepFreeze, floorWith, projectWith } from './edit-test-support'
import { mapFloors, mapIds, withoutIds } from './project-slices'

interface Item {
  id: string
  label: string
}

function item(id: string): Item {
  return { id, label: `item ${id}` }
}

function ids(...values: string[]): ReadonlySet<string> {
  return new Set(values)
}

describe('withoutIds', () => {
  it('removes the items whose id is named and keeps the others in order', () => {
    const items = [item('a'), item('b'), item('c')]

    expect(withoutIds(items, ids('a', 'c'))).toEqual([item('b')])
  })

  it('returns the given array when no id matches', () => {
    const items = [item('a'), item('b')]

    expect(withoutIds(items, ids('z'))).toBe(items)
  })

  it('does not write to the given array', () => {
    const items = deepFreeze([item('a'), item('b')])

    expect(() => withoutIds(items, ids('a'))).not.toThrow()
  })
})

describe('mapIds', () => {
  const rename = (target: Item): Item => ({ ...target, label: 'renamed' })

  it('replaces only the items whose id is named', () => {
    const items = [item('a'), item('b'), item('c')]

    const result = mapIds(items, ids('b'), rename)

    expect(result).toEqual([item('a'), { id: 'b', label: 'renamed' }, item('c')])
  })

  it('keeps every other item as the same object', () => {
    const items = [item('a'), item('b'), item('c')]

    const result = mapIds(items, ids('b'), rename)

    expect(result[0]).toBe(items[0])
    expect(result[2]).toBe(items[2])
  })

  it('returns the given array when no id matches', () => {
    const items = [item('a'), item('b')]

    expect(mapIds(items, ids('z'), rename)).toBe(items)
  })

  it('does not write to the given array', () => {
    const items = deepFreeze([item('a'), item('b')])

    expect(() => mapIds(items, ids('a'), rename)).not.toThrow()
  })
})

describe('mapFloors', () => {
  const renameFloor =
    (floorId: string) =>
    (target: Floor): Floor =>
      target.id === floorId ? { ...target, name: 'Renamed' } : target

  it('returns the given project when every floor comes back unchanged', () => {
    const project = projectWith([floorWith('one'), floorWith('two')])

    expect(mapFloors(project, (each) => each)).toBe(project)
  })

  it('returns a project with a new floors array when one floor changed', () => {
    const project = projectWith([floorWith('one'), floorWith('two')])

    const result = mapFloors(project, renameFloor('two'))

    expect(result).not.toBe(project)
    expect(result.floors).not.toBe(project.floors)
    expect(result.floors.map((each) => each.name)).toEqual(['one', 'Renamed'])
  })

  it('keeps the floors that did not change and every other slice as the same objects', () => {
    const project = projectWith([floorWith('one'), floorWith('two')])

    const result = mapFloors(project, renameFloor('two'))

    expect(result.floors[0]).toBe(project.floors[0])
    expect(result.meta).toBe(project.meta)
    expect(result.stairs).toBe(project.stairs)
    expect(result.environmentScenes).toBe(project.environmentScenes)
  })

  it('does not write to the given project', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 1000, y: 0 }, { id: 'wall' })
    const project = deepFreeze(projectWith([floorWith('one', { walls: [wall] }), floorWith('two')]))

    expect(() => mapFloors(project, renameFloor('one'))).not.toThrow()
  })
})
