import { describe, expect, it } from 'vitest'
import { createDimension } from '../model/factories'
import type { Dimension, Point, Project } from '../model/types'
import { dimensionEdit } from './dimension-edit'
import { deepFreeze, floorWith, projectWith } from '../elements/edit-test-support'

function dimension(id: string, offset = 0): Dimension {
  return createDimension({ id, start: { x: 100, y: 200 }, end: { x: 4100, y: 200 }, offset })
}

function remove(project: Project, ...ids: string[]): Project {
  const result = dimensionEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('dimensionEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = dimensionEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('dimensionEdit has no translate')
  return result
}

describe('removing a dimension as an element', () => {
  it('drops the named dimension and keeps the others as the same objects', () => {
    const other = dimension('m2')
    const project = projectWith([floorWith('ground', { dimensions: [dimension('m1'), other] })])

    const floor = remove(project, 'm1').floors[0]

    expect(floor?.dimensions).toEqual([other])
    expect(floor?.dimensions[0]).toBe(other)
  })

  it('finds a dimension on a floor that is not the first and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { dimensions: [dimension('m1')] })
    const upper = floorWith('upper', { dimensions: [dimension('m2')] })

    const result = remove(projectWith([ground, upper]), 'm2')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.dimensions).toEqual([])
  })

  it('returns the project it received when the id names no dimension', () => {
    const project = projectWith([floorWith('ground', { dimensions: [dimension('m1')] })])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { dimensions: [dimension('m1'), dimension('m2')] })]),
    )

    expect(() => remove(project, 'm1')).not.toThrow()
  })
})

describe('moving a dimension as an element', () => {
  const delta: Point = { x: 150, y: -50 }

  it('adds the delta to both measured points', () => {
    const project = projectWith([floorWith('ground', { dimensions: [dimension('m1')] })])

    const moved = translate(project, ['m1'], delta).floors[0]?.dimensions[0]

    expect(moved?.start).toEqual({ x: 250, y: 150 })
    expect(moved?.end).toEqual({ x: 4250, y: 150 })
  })

  it('keeps the id and the offset of the moved dimension', () => {
    const project = projectWith([floorWith('ground', { dimensions: [dimension('m1', 300)] })])

    expect(translate(project, ['m1'], delta).floors[0]?.dimensions[0]).toMatchObject({
      id: 'm1',
      offset: 300,
    })
  })

  it('keeps the other dimensions as the same objects', () => {
    const other = dimension('m2')
    const project = projectWith([floorWith('ground', { dimensions: [dimension('m1'), other] })])

    expect(translate(project, ['m1'], delta).floors[0]?.dimensions[1]).toBe(other)
  })

  it('moves a dimension on a floor that is not the first and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { dimensions: [dimension('m1')] })
    const upper = floorWith('upper', { dimensions: [dimension('m2')] })

    const result = translate(projectWith([ground, upper]), ['m2'], delta)

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.dimensions[0]?.start).toEqual({ x: 250, y: 150 })
  })

  it('returns the project it received when the id names no dimension', () => {
    const project = projectWith([floorWith('ground', { dimensions: [dimension('m1')] })])

    expect(translate(project, ['missing'], delta)).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { dimensions: [dimension('m1')] })]),
    )

    expect(() => translate(project, ['m1'], delta)).not.toThrow()
  })
})
