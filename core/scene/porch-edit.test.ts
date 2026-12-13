import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { createEmptyProject, createFloor } from '../model/factories'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { isPorchPaintKey } from '../paint/porch-paint-keys'
import { samplePorch } from '../porch/porch-samples-test-support'
import { porchEdit } from './porch-edit'

function deepFreeze<Value>(value: Value): Value {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(deepFreeze)
  }
  return value
}

function porch(id: string, overrides: Partial<Porch> = {}): Porch {
  return samplePorch({ id, ...overrides })
}

function floorWith(id: string, porches?: Porch[]): Floor {
  const floor = createFloor(id, { id })
  return porches === undefined ? floor : { ...floor, porches }
}

function projectWith(floors: Floor[], paint?: Project['paint']): Project {
  const project: Project = {
    ...createEmptyProject({
      name: 'House',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    }),
    floors,
  }
  return paint === undefined ? project : { ...project, paint }
}

const cedar = solidTreatment(colorFromHex('#8a6a4a'), 'cedar')
const keyOf = (ref: SurfaceRef): string => surfaceKey(ref)
const floorSurfaceKey = (porchId: string): string => keyOf({ kind: 'porch-floor', porchId })
const roofSurfaceKey = (porchId: string): string =>
  keyOf({ kind: 'porch-roof', porchId, edgeId: 'south' })
const railingKey = (porchId: string): string =>
  keyOf({ kind: 'porch-part', porchId, part: 'railing' })
const houseFloorKey = keyOf({ kind: 'floor', floorId: 'ground' })

function remove(project: Project, ...ids: string[]): Project {
  const result = porchEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('porchEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = porchEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('porchEdit has no translate')
  return result
}

describe('removing a porch as an element', () => {
  it('finds the porch on whichever floor stores it and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', [porch('a')])
    const upper = floorWith('upper', [porch('b'), porch('c')])
    const attic = floorWith('attic')
    const project = projectWith([ground, upper, attic])

    const result = remove(project, 'b')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.porches?.map((kept) => kept.id)).toEqual(['c'])
    expect(result.floors[2]).toBe(attic)
  })

  it('leaves a floor with no porches key when its last porch goes', () => {
    const result = remove(projectWith([floorWith('ground', [porch('a')])]), 'a')

    expect('porches' in (result.floors[0] ?? {})).toBe(false)
  })

  it('drops every paint key of the porch and keeps the other keys', () => {
    const project = projectWith([floorWith('ground', [porch('a'), porch('b')])], {
      [floorSurfaceKey('a')]: cedar,
      [roofSurfaceKey('a')]: cedar,
      [railingKey('a')]: cedar,
      [railingKey('b')]: cedar,
      [houseFloorKey]: cedar,
    })

    const result = remove(project, 'a')

    expect(Object.keys(result.paint ?? {}).some((key) => isPorchPaintKey(key, 'a'))).toBe(false)
    expect(Object.keys(result.paint ?? {}).sort()).toEqual([railingKey('b'), houseFloorKey].sort())
  })

  it('leaves no paint key when removing the porch empties the paint map', () => {
    const project = projectWith([floorWith('ground', [porch('a')])], {
      [floorSurfaceKey('a')]: cedar,
      [railingKey('a')]: cedar,
    })

    expect('paint' in remove(project, 'a')).toBe(false)
  })

  it('returns the project it received when the id names no porch', () => {
    const project = projectWith([floorWith('ground', [porch('a')])], {
      [floorSurfaceKey('a')]: cedar,
    })

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', [porch('a')])], { [railingKey('a')]: cedar }),
    )

    expect(() => remove(project, 'a')).not.toThrow()
  })
})

describe('moving a porch as an element', () => {
  const delta: Point = { x: 150, y: -50 }
  const moveOnly = (original: Porch): Porch | undefined =>
    translate(projectWith([floorWith('ground', [original])]), [original.id], delta).floors[0]
      ?.porches?.[0]

  it('adds the delta to the start of every outline edge and keeps each edge id, kind, and roof edge', () => {
    const original = porch('a')
    const outline = original.outline.map((edge, index) =>
      index === 1 ? { ...edge, roofEdge: 'gable' as const } : edge,
    )

    const moved = moveOnly({ ...original, outline })

    expect(moved?.outline).toEqual(
      outline.map((edge) => ({
        ...edge,
        start: { x: edge.start.x + delta.x, y: edge.start.y + delta.y },
      })),
    )
  })

  it('leaves the steps unchanged because a step position is a distance along its edge', () => {
    const original = porch('a')

    expect(moveOnly(original)?.steps).toEqual(original.steps)
  })

  it('keeps the supports, the railing, the roof, and the deck drop', () => {
    const original = porch('a')

    expect(moveOnly(original)).toMatchObject({
      id: 'a',
      deckDrop: original.deckDrop,
      plateHeight: original.plateHeight,
      supports: original.supports,
      railing: original.railing,
      roof: original.roof,
    })
  })

  it('moves a porch on a later floor and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', [porch('a')])
    const upper = floorWith('upper', [porch('b')])

    const result = translate(projectWith([ground, upper]), ['b'], delta)

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.porches?.[0]?.outline[0]?.start).toEqual({ x: 150, y: -50 })
  })

  it('keeps a floor with no porches key as the same object', () => {
    const attic = floorWith('attic')
    const ground = floorWith('ground', [porch('a')])

    const result = translate(projectWith([attic, ground]), ['a'], delta)

    expect(result.floors[0]).toBe(attic)
    expect(result.floors[1]?.porches?.[0]?.outline[0]?.start).toEqual({ x: 150, y: -50 })
  })

  it('keeps a second porch on the same floor as the same object', () => {
    const other = porch('b')
    const project = projectWith([floorWith('ground', [porch('a'), other])])

    const result = translate(project, ['a'], delta)

    expect(result.floors[0]?.porches?.[1]).toBe(other)
  })

  it('returns the project it received when the id names no porch', () => {
    const project = projectWith([floorWith('ground', [porch('a')])])

    expect(translate(project, ['missing'], delta)).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([floorWith('ground', [porch('a')])]))

    expect(() => translate(project, ['a'], delta)).not.toThrow()
  })
})
