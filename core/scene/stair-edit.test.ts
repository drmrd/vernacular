import { describe, expect, it } from 'vitest'
import { createEmptyProject, createStair } from '../model/factories'
import type { Point, Project, Stair } from '../model/types'
import { deepFreeze, floorWith } from '../elements/edit-test-support'
import { stairEdit } from './stair-edit'

function stair(id: string, position: Point = { x: 0, y: 0 }): Stair {
  return createStair({
    id,
    position,
    runType: 'l-turn',
    width: 900,
    length: 3000,
    rotation: Math.PI / 2,
    connection: { fromFloorId: 'ground', toFloorId: 'upper' },
  })
}

function projectWith(stairs: Stair[]): Project {
  return {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    floors: [floorWith('ground'), floorWith('upper')],
    stairs,
  }
}

function remove(project: Project, ...ids: string[]): Project {
  const result = stairEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('stairEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = stairEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('stairEdit has no translate')
  return result
}

describe('removing a stair as an element', () => {
  it('drops the named stair and keeps the others as the same objects', () => {
    const [first, second, third] = [stair('a'), stair('b'), stair('c')]
    const project = projectWith([first!, second!, third!])

    const result = remove(project, 'b')

    expect(result.stairs).toHaveLength(2)
    expect(result.stairs[0]).toBe(first)
    expect(result.stairs[1]).toBe(third)
  })

  it('keeps the stairs list, empty, when the last stair goes', () => {
    const result = remove(projectWith([stair('a')]), 'a')

    expect(result.stairs).toEqual([])
  })

  it('leaves the floors as the same array', () => {
    const project = projectWith([stair('a'), stair('b')])

    expect(remove(project, 'a').floors).toBe(project.floors)
  })

  it('returns the project it received when the id names no stair', () => {
    const project = projectWith([stair('a')])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([stair('a')]))

    expect(() => remove(project, 'a')).not.toThrow()
  })
})

describe('moving a stair as an element', () => {
  it('adds the delta to the position and keeps the connection and the run', () => {
    const moved = stair('a', { x: 1000, y: 2000 })
    const project = projectWith([moved])

    const result = translate(project, ['a'], { x: 150, y: -50 })

    expect(result.stairs[0]).toEqual({ ...moved, position: { x: 1150, y: 1950 } })
  })

  it('keeps the stairs it does not move as the same objects', () => {
    const [moved, kept] = [stair('a'), stair('b')]

    const result = translate(projectWith([moved, kept]), ['a'], { x: 10, y: 10 })

    expect(result.stairs[1]).toBe(kept)
  })

  it('leaves the floors as the same array', () => {
    const project = projectWith([stair('a')])

    expect(translate(project, ['a'], { x: 10, y: 10 }).floors).toBe(project.floors)
  })

  it('returns the project it received when the id names no stair', () => {
    const project = projectWith([stair('a')])

    expect(translate(project, ['missing'], { x: 10, y: 10 })).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([stair('a')]))

    expect(() => translate(project, ['a'], { x: 10, y: 10 })).not.toThrow()
  })
})
