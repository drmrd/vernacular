import { describe, expect, it } from 'vitest'
import type { AssetReference } from '../model/asset-reference'
import { createUnderlay } from '../model/factories'
import type { Point, Project, Underlay } from '../model/types'
import { deepFreeze, floorWith, projectWith } from '../elements/edit-test-support'
import { underlayEdit } from './underlay-edit'

const image: AssetReference = { scope: 'project', contentHash: 'deadbeef' }

function underlay(id: string, fields: Partial<Underlay> = {}): Underlay {
  return { ...createUnderlay({ image, width: 1024, height: 768 }), id, ...fields }
}

function remove(project: Project, ...ids: string[]): Project {
  const result = underlayEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('underlayEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = underlayEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('underlayEdit has no translate')
  return result
}

describe('removing an underlay as an element', () => {
  it('drops the named underlay and keeps the others as the same objects', () => {
    const other = underlay('u2')
    const project = projectWith([floorWith('ground', { underlays: [underlay('u1'), other] })])

    const floor = remove(project, 'u1').floors[0]

    expect(floor?.underlays).toEqual([other])
    expect(floor?.underlays[0]).toBe(other)
  })

  it('drops an underlay on whichever floor stores it and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { underlays: [underlay('u1')] })
    const upper = floorWith('upper', { underlays: [underlay('u2')] })

    const result = remove(projectWith([ground, upper]), 'u2')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.underlays).toEqual([])
  })

  it('returns the project it received when the id names no underlay', () => {
    const project = projectWith([floorWith('ground', { underlays: [underlay('u1')] })])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { underlays: [underlay('u1'), underlay('u2')] })]),
    )

    expect(() => remove(project, 'u1')).not.toThrow()
  })
})

describe('moving an underlay as an element', () => {
  const delta: Point = { x: 150, y: -50 }

  function placed(id: string): Underlay {
    return underlay(id, {
      placement: { offset: { x: 1000, y: 2000 }, millimetersPerPixel: 2.5, rotation: 0.5 },
      opacity: 0.4,
      visible: false,
    })
  }

  it('adds the delta to the placement offset', () => {
    const project = projectWith([floorWith('ground', { underlays: [placed('u1')] })])

    expect(translate(project, ['u1'], delta).floors[0]?.underlays[0]?.placement.offset).toEqual({
      x: 1150,
      y: 1950,
    })
  })

  it('keeps the scale, the rotation, the opacity, the visibility, and the source', () => {
    const original = placed('u1')
    const project = projectWith([floorWith('ground', { underlays: [original] })])

    const moved = translate(project, ['u1'], delta).floors[0]?.underlays[0]

    expect(moved).toMatchObject({
      id: 'u1',
      opacity: 0.4,
      visible: false,
      source: original.source,
      placement: { millimetersPerPixel: 2.5, rotation: 0.5 },
    })
  })

  it('keeps the underlays that were not named as the same objects', () => {
    const other = underlay('u2')
    const project = projectWith([floorWith('ground', { underlays: [placed('u1'), other] })])

    expect(translate(project, ['u1'], delta).floors[0]?.underlays[1]).toBe(other)
  })

  it('moves two underlays on two floors named in one call', () => {
    const project = projectWith([
      floorWith('ground', { underlays: [placed('u1')] }),
      floorWith('upper', { underlays: [placed('u2')] }),
    ])

    const result = translate(project, ['u1', 'u2'], delta)

    expect(result.floors[0]?.underlays[0]?.placement.offset).toEqual({ x: 1150, y: 1950 })
    expect(result.floors[1]?.underlays[0]?.placement.offset).toEqual({ x: 1150, y: 1950 })
  })

  it('keeps a floor that holds none of the named underlays as the same object', () => {
    const ground = floorWith('ground', { underlays: [placed('u1')] })
    const upper = floorWith('upper', { underlays: [placed('u2')] })

    expect(translate(projectWith([ground, upper]), ['u2'], delta).floors[0]).toBe(ground)
  })

  it('returns the project it received when the id names no underlay', () => {
    const project = projectWith([floorWith('ground', { underlays: [placed('u1')] })])

    expect(translate(project, ['missing'], delta)).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([floorWith('ground', { underlays: [placed('u1')] })]))

    expect(() => translate(project, ['u1'], delta)).not.toThrow()
  })
})
