import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'
import type { Roof } from '../model/roof'
import type { Point, Project } from '../model/types'
import { isRoofPaintKey } from '../paint/roof-paint-keys'
import { checkedRoof } from '../roof/roof-rules'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { deepFreeze, floorWith, projectWith } from '../elements/edit-test-support'
import { roofEdit } from './roof-edit'

function roof(id: string, overrides: Partial<Roof> = {}): Roof {
  return sampleRoof(GABLE_KINDS, { id, ...overrides })
}

const slate = solidTreatment(colorFromHex('#4a4f55'), 'slate')
const keyOf = (ref: SurfaceRef): string => surfaceKey(ref)
const planeKey = (roofId: string): string => keyOf({ kind: 'roof-plane', roofId, edgeId: 'south' })
const gableKey = (roofId: string): string =>
  keyOf({ kind: 'gable-wall', roofId, edgeId: 'east', side: 'outside' })
const trimKey = (roofId: string): string => keyOf({ kind: 'roof-trim', roofId })
const gutterKey = (roofId: string): string => keyOf({ kind: 'roof-gutter', roofId })
const floorKey = keyOf({ kind: 'floor', floorId: 'ground' })

function remove(project: Project, ...ids: string[]): Project {
  const result = roofEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('roofEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = roofEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('roofEdit has no translate')
  return result
}

describe('removing a roof as an element', () => {
  it('finds the roof on whichever floor stores it and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { roofs: [roof('a')] })
    const upper = floorWith('upper', { roofs: [roof('b'), roof('c')] })
    const attic = floorWith('attic')
    const project = projectWith([ground, upper, attic])

    const result = remove(project, 'b')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.roofs?.map((kept) => kept.id)).toEqual(['c'])
    expect(result.floors[2]).toBe(attic)
  })

  it('leaves a floor with no roofs key when its last roof goes', () => {
    const result = remove(projectWith([floorWith('ground', { roofs: [roof('a')] })]), 'a')

    expect('roofs' in (result.floors[0] ?? {})).toBe(false)
  })

  it('drops every paint key of the roof and keeps the other keys', () => {
    const project = projectWith([floorWith('ground', { roofs: [roof('a'), roof('b')] })], {
      [planeKey('a')]: slate,
      [gableKey('a')]: slate,
      [trimKey('a')]: slate,
      [gutterKey('a')]: slate,
      [planeKey('b')]: slate,
      [floorKey]: slate,
    })

    const result = remove(project, 'a')

    expect(Object.keys(result.paint ?? {}).some((key) => isRoofPaintKey(key, 'a'))).toBe(false)
    expect(Object.keys(result.paint ?? {}).sort()).toEqual([planeKey('b'), floorKey].sort())
  })

  it('leaves no paint key when removing the roof empties the paint map', () => {
    const project = projectWith([floorWith('ground', { roofs: [roof('a')] })], {
      [planeKey('a')]: slate,
      [trimKey('a')]: slate,
      [gutterKey('a')]: slate,
    })

    expect('paint' in remove(project, 'a')).toBe(false)
  })

  it('returns the project it received when the id names no roof', () => {
    const project = projectWith([floorWith('ground', { roofs: [roof('a')] })], {
      [planeKey('a')]: slate,
    })

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { roofs: [roof('a')] })], { [trimKey('a')]: slate }),
    )

    expect(() => remove(project, 'a')).not.toThrow()
  })
})

describe('moving a roof as an element', () => {
  const delta: Point = { x: 150, y: -50 }

  it('adds the delta to the start of every outline edge and keeps each edge id and kind', () => {
    const original = roof('a')
    const project = projectWith([floorWith('ground', { roofs: [original] })])

    const moved = translate(project, ['a'], delta).floors[0]?.roofs?.[0]

    expect(moved?.outline).toEqual(
      original.outline.map((edge) => ({
        ...edge,
        start: { x: edge.start.x + delta.x, y: edge.start.y + delta.y },
      })),
    )
  })

  it('keeps the pitch and the overhangs', () => {
    const original = roof('a')

    const moved = translate(projectWith([floorWith('ground', { roofs: [original] })]), ['a'], delta)
      .floors[0]?.roofs?.[0]

    expect(moved).toMatchObject({
      id: 'a',
      pitch: original.pitch,
      overhang: original.overhang,
      rakeOverhang: original.rakeOverhang,
    })
  })

  it('still passes the roof rules and keeps the winding', () => {
    const project = projectWith([floorWith('ground', { roofs: [roof('a')] })])

    const moved = translate(project, ['a'], delta).floors[0]?.roofs?.[0]

    expect(moved).toBeDefined()
    expect(checkedRoof(moved as Roof)).toBe(moved)
  })

  it('moves a roof on a later floor and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { roofs: [roof('a')] })
    const upper = floorWith('upper', { roofs: [roof('b')] })

    const result = translate(projectWith([ground, upper]), ['b'], delta)

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.roofs?.[0]?.outline[0]?.start).toEqual({ x: 150, y: -50 })
  })

  it('keeps a floor with no roofs key as the same object', () => {
    const attic = floorWith('attic')
    const ground = floorWith('ground', { roofs: [roof('a')] })

    const result = translate(projectWith([attic, ground]), ['a'], delta)

    expect(result.floors[0]).toBe(attic)
    expect(result.floors[1]?.roofs?.[0]?.outline[0]?.start).toEqual({ x: 150, y: -50 })
  })

  it('returns the project it received when the id names no roof', () => {
    const project = projectWith([floorWith('ground', { roofs: [roof('a')] })])

    expect(translate(project, ['missing'], delta)).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([floorWith('ground', { roofs: [roof('a')] })]))

    expect(() => translate(project, ['a'], delta)).not.toThrow()
  })
})
