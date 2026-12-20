import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { pathEnd, pathStart, wallPath } from '../geometry/wall-path'
import { createDimension, createOpening, createWall } from '../model/factories'
import { solidTreatment, surfaceKey } from '../model/paint'
import type { Dimension, Opening, Point, Project, Wall } from '../model/types'
import { deepFreeze, floorWith, projectWith } from '../elements/edit-test-support'
import { wallEdit } from './wall-edit'

function wall(id: string, start: Point = { x: 0, y: 0 }, end: Point = { x: 4000, y: 0 }): Wall {
  return createWall(start, end, { id })
}

function door(id: string, hostWallId: string): Opening {
  return createOpening({ id, type: 'door', hostWallId, position: 1000 })
}

function dimension(id: string): Dimension {
  return createDimension({ id, start: { x: 0, y: 0 }, end: { x: 4000, y: 0 } })
}

const plaster = solidTreatment(colorFromHex('#e8e0d0'), 'plaster')
const paintMap = { [surfaceKey({ kind: 'wall-face', wallId: 'a', side: 'left' })]: plaster }
const roomRecords = [
  {
    id: 'parlor',
    floorId: 'ground',
    boundary: ['a', 'b', 'c'].map((wallId) => ({ wallId })),
    name: 'Parlor',
  },
]

function remove(project: Project, ...ids: string[]): Project {
  const result = wallEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('wallEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = wallEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('wallEdit has no translate')
  return result
}

describe('removing a wall as an element', () => {
  it('drops the named wall from its floor and leaves its openings to the opening kind', () => {
    const project = projectWith([
      floorWith('ground', {
        walls: [wall('a'), wall('b')],
        openings: [door('d1', 'a'), door('d2', 'a'), door('d3', 'b')],
      }),
    ])

    const floor = remove(project, 'a').floors[0]

    expect(floor?.walls.map((kept) => kept.id)).toEqual(['b'])
    expect(floor?.openings.map((kept) => kept.id)).toEqual(['d1', 'd2', 'd3'])
  })

  it('keeps the other walls, the openings on other walls, and the dimensions as the same objects', () => {
    const [other, hosted, measure] = [wall('b'), door('d3', 'b'), dimension('m')]
    const project = projectWith([
      floorWith('ground', {
        walls: [wall('a'), other],
        openings: [door('d1', 'a'), hosted],
        dimensions: [measure],
      }),
    ])

    const floor = remove(project, 'a').floors[0]

    expect(floor?.walls[0]).toBe(other)
    expect(floor?.openings.find((kept) => kept.id === 'd3')).toBe(hosted)
    expect(floor?.dimensions[0]).toBe(measure)
  })

  it('finds a wall on a floor that is not the first and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { walls: [wall('a')] })
    const upper = floorWith('upper', { walls: [wall('b'), wall('c')], openings: [door('d', 'b')] })
    const attic = floorWith('attic')

    const result = remove(projectWith([ground, upper, attic]), 'b')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.walls.map((kept) => kept.id)).toEqual(['c'])
    expect(result.floors[2]).toBe(attic)
  })

  it('leaves the paint and the room records as the same objects', () => {
    const project: Project = {
      ...projectWith([floorWith('ground', { walls: [wall('a')] })], paintMap),
      roomRecords,
    }

    const result = remove(project, 'a')

    expect(result.paint).toBe(paintMap)
    expect(result.roomRecords).toBe(roomRecords)
  })

  it('returns the project it received when the id names no wall', () => {
    const project = projectWith([floorWith('ground', { walls: [wall('a')] })])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([
        floorWith('ground', { walls: [wall('a'), wall('b')], openings: [door('d', 'a')] }),
      ]),
    )

    expect(() => remove(project, 'a')).not.toThrow()
  })
})

describe('moving a wall as an element', () => {
  const delta: Point = { x: 150, y: -50 }

  it('adds the delta to both ends of the named wall', () => {
    const start = { x: 100, y: 200 }
    const end = { x: 4100, y: 200 }
    const project = projectWith([floorWith('ground', { walls: [wall('a', start, end)] })])

    const moved = translate(project, ['a'], delta).floors[0]?.walls[0]
    const path = wallPath(moved ?? wall('missing'))

    expect(pathStart(path)).toEqual({ x: 250, y: 150 })
    expect(pathEnd(path)).toEqual({ x: 4250, y: 150 })
  })

  it('keeps the id and thickness of the moved wall', () => {
    const original = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'a', thickness: 230 })
    const project = projectWith([floorWith('ground', { walls: [original] })])

    expect(translate(project, ['a'], delta).floors[0]?.walls[0]).toMatchObject({
      id: 'a',
      thickness: 230,
    })
  })

  it('keeps a wall that shares an end with the moved wall as the same object', () => {
    const neighbor = wall('b', { x: 4000, y: 0 }, { x: 4000, y: 3000 })
    const project = projectWith([floorWith('ground', { walls: [wall('a'), neighbor] })])

    const result = translate(project, ['a'], delta)

    expect(result.floors[0]?.walls[1]).toBe(neighbor)
  })

  it('keeps an opening on the moved wall as the same object because it rides the wall', () => {
    const hosted = door('d', 'a')
    const project = projectWith([floorWith('ground', { walls: [wall('a')], openings: [hosted] })])

    const result = translate(project, ['a'], delta)

    expect(result.floors[0]?.openings[0]).toBe(hosted)
  })

  it('moves a wall on a floor that is not the first and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { walls: [wall('a')] })
    const upper = floorWith('upper', { walls: [wall('b')] })

    const result = translate(projectWith([ground, upper]), ['b'], delta)

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.walls[0]?.start).toEqual({ x: 150, y: -50 })
  })

  it('returns the project it received when the id names no wall', () => {
    const project = projectWith([floorWith('ground', { walls: [wall('a')] })])

    expect(translate(project, ['missing'], delta)).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { walls: [wall('a')], openings: [door('d', 'a')] })]),
    )

    expect(() => translate(project, ['a'], delta)).not.toThrow()
  })
})
