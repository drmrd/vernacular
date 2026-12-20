import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import { floorWith, projectWith } from '../elements/edit-test-support'
import { createOpening, createWall } from '../model/factories'
import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { bayEdit } from './bay-edit'

function bay(id: string, overrides: Partial<Bay> = {}): Bay {
  return sampleBay({ id, ...overrides })
}

function remove(project: Project, ...ids: string[]): Project {
  const result = bayEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('bayEdit has no remove')
  return result
}

describe('removing a bay as an element', () => {
  it('finds the bay on whichever floor stores it and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { bays: [bay('a')] })
    const upper = floorWith('upper', { bays: [bay('b'), bay('c', { position: 1500 })] })
    const attic = floorWith('attic')
    const project = projectWith([ground, upper, attic])

    const result = remove(project, 'b')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.bays?.map((kept) => kept.id)).toEqual(['c'])
    expect(result.floors[2]).toBe(attic)
  })

  it('removes every bay that the ids name', () => {
    const ground = floorWith('ground', {
      bays: [bay('a'), bay('b', { position: 1500 }), bay('c', { position: 7000, width: 1000 })],
    })

    const result = remove(projectWith([ground]), 'a', 'c')

    expect(result.floors[0]?.bays?.map((kept) => kept.id)).toEqual(['b'])
  })

  it('leaves a floor with no bays key when its last bay goes', () => {
    const result = remove(projectWith([floorWith('ground', { bays: [bay('a')] })]), 'a')

    expect('bays' in (result.floors[0] ?? {})).toBe(false)
  })

  it('leaves the wall and the openings of the wall in place', () => {
    const wall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: 'south' })
    const door = createOpening({ id: 'd1', type: 'door', hostWallId: 'south', position: 1000 })
    const ground = floorWith('ground', { walls: [wall], openings: [door], bays: [bay('a')] })

    const result = remove(projectWith([ground]), 'a')

    expect(result.floors[0]?.walls).toBe(ground.walls)
    expect(result.floors[0]?.openings).toBe(ground.openings)
  })

  it('returns the project it received when the id names no bay', () => {
    const project = projectWith([floorWith('ground', { bays: [bay('a')] })])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not change the project it received', () => {
    const project = projectWith([floorWith('ground', { bays: [bay('a')] })])
    const before = structuredClone(project)

    remove(project, 'a')

    expect(project).toEqual(before)
  })

  it('offers no translate yet, because a bay slides along its wall and not across the plan', () => {
    expect(bayEdit.translate).toBeUndefined()
  })
})
