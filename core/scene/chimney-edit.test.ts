import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { createChimney, createEmptyProject } from '../model/factories'
import { solidTreatment, surfaceKey } from '../model/paint'
import type { Chimney, Point, Project } from '../model/types'
import { chimneyEdit } from './chimney-edit'

function deepFreeze<Value>(value: Value): Value {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
  }
  return value
}

function chimney(id: string, position: Point = { x: 0, y: 0 }): Chimney {
  return createChimney({ id, position, baseFloorId: 'ground', width: 700, depth: 500 })
}

function projectWith(chimneys: Chimney[], paint?: Project['paint']): Project {
  const project: Project = {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    chimneys,
  }
  return paint === undefined ? project : { ...project, paint }
}

const brick = solidTreatment(colorFromHex('#8a3b2a'), 'brick')
const chimneyKey = (chimneyId: string): string => surfaceKey({ kind: 'chimney', chimneyId })

function remove(project: Project, ...ids: string[]): Project {
  const result = chimneyEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('chimneyEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = chimneyEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('chimneyEdit has no translate')
  return result
}

describe('removing a chimney stack as an element', () => {
  it('drops the named stack and keeps the others as the same objects', () => {
    const [first, second, third] = [chimney('a'), chimney('b'), chimney('c')]
    const project = projectWith([first!, second!, third!])

    const result = remove(project, 'b')

    expect(result.chimneys).toHaveLength(2)
    expect(result.chimneys?.[0]).toBe(first)
    expect(result.chimneys?.[1]).toBe(third)
  })

  it('leaves a project with no chimneys key when the last stack goes', () => {
    const result = remove(projectWith([chimney('a')]), 'a')

    expect('chimneys' in result).toBe(false)
  })

  it('drops the paint entry of the stack and keeps every other entry', () => {
    const project = projectWith([chimney('a'), chimney('b')], {
      [chimneyKey('a')]: brick,
      [chimneyKey('b')]: brick,
      [surfaceKey({ kind: 'floor', floorId: 'ground' })]: brick,
    })

    const result = remove(project, 'a')

    expect(Object.keys(result.paint ?? {}).sort()).toEqual(
      [chimneyKey('b'), surfaceKey({ kind: 'floor', floorId: 'ground' })].sort(),
    )
  })

  it('leaves paint undefined when removing the stack empties the paint map', () => {
    const project = projectWith([chimney('a')], { [chimneyKey('a')]: brick })

    expect(remove(project, 'a').paint).toBeUndefined()
  })

  it('returns the project it received when the id names no stack', () => {
    const project = projectWith([chimney('a')], { [chimneyKey('a')]: brick })

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([chimney('a')], { [chimneyKey('a')]: brick }))

    expect(() => remove(project, 'a')).not.toThrow()
  })
})

describe('moving a chimney stack as an element', () => {
  it('adds the delta to the position and changes nothing else on the stack', () => {
    const stack = chimney('a', { x: 1000, y: 2000 })
    const project = projectWith([stack])

    const result = translate(project, ['a'], { x: 150, y: -50 })

    expect(result.chimneys?.[0]).toEqual({ ...stack, position: { x: 1150, y: 1950 } })
  })

  it('keeps the stacks it does not move as the same objects', () => {
    const [moved, kept] = [chimney('a'), chimney('b')]

    const result = translate(projectWith([moved, kept]), ['a'], { x: 10, y: 10 })

    expect(result.chimneys?.[1]).toBe(kept)
  })

  it('returns the project it received when the id names no stack', () => {
    const project = projectWith([chimney('a')])

    expect(translate(project, ['missing'], { x: 10, y: 10 })).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([chimney('a')]))

    expect(() => translate(project, ['a'], { x: 10, y: 10 })).not.toThrow()
  })
})
