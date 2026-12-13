import { describe, expect, it } from 'vitest'
import { createOpening, createWall } from '../model/factories'
import type { Opening, Project, Wall } from '../model/types'
import { deepFreeze, floorWith, projectWith } from '../elements/edit-test-support'
import { openingEdit } from './opening-edit'

function wall(id: string): Wall {
  return createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id })
}

function door(id: string, hostWallId: string): Opening {
  return createOpening({ id, type: 'door', hostWallId, position: 1000 })
}

function remove(project: Project, ...ids: string[]): Project {
  const result = openingEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('openingEdit has no remove')
  return result
}

describe('removing an opening as an element', () => {
  it('drops the named opening and keeps its host wall as the same object', () => {
    const host = wall('a')
    const project = projectWith([
      floorWith('ground', { walls: [host], openings: [door('d1', 'a'), door('d2', 'a')] }),
    ])

    const floor = remove(project, 'd1').floors[0]

    expect(floor?.openings.map((kept) => kept.id)).toEqual(['d2'])
    expect(floor?.walls[0]).toBe(host)
  })

  it('keeps the other openings as the same objects', () => {
    const other = door('d2', 'a')
    const project = projectWith([
      floorWith('ground', { walls: [wall('a')], openings: [door('d1', 'a'), other] }),
    ])

    expect(remove(project, 'd1').floors[0]?.openings[0]).toBe(other)
  })

  it('drops every opening named in one call', () => {
    const project = projectWith([
      floorWith('ground', {
        walls: [wall('a')],
        openings: [door('d1', 'a'), door('d2', 'a'), door('d3', 'a')],
      }),
    ])

    const floor = remove(project, 'd1', 'd3').floors[0]

    expect(floor?.openings.map((kept) => kept.id)).toEqual(['d2'])
  })

  it('finds an opening on a floor that is not the first and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { walls: [wall('a')], openings: [door('d1', 'a')] })
    const upper = floorWith('upper', { walls: [wall('b')], openings: [door('d2', 'b')] })

    const result = remove(projectWith([ground, upper]), 'd2')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.openings).toEqual([])
  })

  it('returns the project it received when the id names no opening', () => {
    const project = projectWith([
      floorWith('ground', { walls: [wall('a')], openings: [door('d1', 'a')] }),
    ])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { walls: [wall('a')], openings: [door('d1', 'a')] })]),
    )

    expect(() => remove(project, 'd1')).not.toThrow()
  })
})

describe('moving an opening as an element', () => {
  it('has no translate, because an opening rides its host wall', () => {
    expect(openingEdit.translate).toBeUndefined()
  })
})
