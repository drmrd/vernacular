import { describe, expect, it } from 'vitest'
import type { AssetReference } from '../model/asset-reference'
import { createFurnitureInstance } from '../model/factories'
import type { FurnitureInstance, Point, Project } from '../model/types'
import { deepFreeze, floorWith, projectWith } from '../elements/edit-test-support'
import { furnitureEdit } from './furniture-edit'

const assetRef: AssetReference = { scope: 'user', contentHash: 'abc123' }

function piece(id: string, fields: Partial<FurnitureInstance> = {}): FurnitureInstance {
  return {
    ...createFurnitureInstance({
      id,
      assetRef,
      position: { x: 1000, y: 2000 },
      footprint: { width: 500, depth: 520 },
    }),
    ...fields,
  }
}

function remove(project: Project, ...ids: string[]): Project {
  const result = furnitureEdit.remove?.(project, ids)
  if (result === undefined) throw new Error('furnitureEdit has no remove')
  return result
}

function translate(project: Project, ids: string[], delta: Point): Project {
  const result = furnitureEdit.translate?.(project, ids, delta)
  if (result === undefined) throw new Error('furnitureEdit has no translate')
  return result
}

describe('removing a furniture piece as an element', () => {
  it('drops the named piece and keeps the others as the same objects', () => {
    const other = piece('f2')
    const project = projectWith([floorWith('ground', { furniture: [piece('f1'), other] })])

    const floor = remove(project, 'f1').floors[0]

    expect(floor?.furniture).toEqual([other])
    expect(floor?.furniture[0]).toBe(other)
  })

  it('drops a piece on whichever floor stores it and keeps the other floors as the same objects', () => {
    const ground = floorWith('ground', { furniture: [piece('f1')] })
    const upper = floorWith('upper', { furniture: [piece('f2')] })

    const result = remove(projectWith([ground, upper]), 'f2')

    expect(result.floors[0]).toBe(ground)
    expect(result.floors[1]?.furniture).toEqual([])
  })

  it('returns the project it received when the id names no piece', () => {
    const project = projectWith([floorWith('ground', { furniture: [piece('f1')] })])

    expect(remove(project, 'missing')).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(
      projectWith([floorWith('ground', { furniture: [piece('f1'), piece('f2')] })]),
    )

    expect(() => remove(project, 'f1')).not.toThrow()
  })
})

describe('moving a furniture piece as an element', () => {
  const delta: Point = { x: 150, y: -50 }

  it('adds the delta to the position', () => {
    const project = projectWith([floorWith('ground', { furniture: [piece('f1')] })])

    expect(translate(project, ['f1'], delta).floors[0]?.furniture[0]?.position).toEqual({
      x: 1150,
      y: 1950,
    })
  })

  it('keeps the rotation, the elevation, and the catalog reference of the moved piece', () => {
    const tilted = piece('f1', { rotation: 37.5, elevationZ: 900 })
    const project = projectWith([floorWith('ground', { furniture: [tilted] })])

    expect(translate(project, ['f1'], delta).floors[0]?.furniture[0]).toMatchObject({
      id: 'f1',
      rotation: 37.5,
      elevationZ: 900,
      assetRef,
    })
  })

  it('keeps the pieces that were not named as the same objects', () => {
    const other = piece('f2')
    const project = projectWith([floorWith('ground', { furniture: [piece('f1'), other] })])

    expect(translate(project, ['f1'], delta).floors[0]?.furniture[1]).toBe(other)
  })

  it('moves two pieces on two floors named in one call', () => {
    const project = projectWith([
      floorWith('ground', { furniture: [piece('f1')] }),
      floorWith('upper', { furniture: [piece('f2')] }),
    ])

    const result = translate(project, ['f1', 'f2'], delta)

    expect(result.floors[0]?.furniture[0]?.position).toEqual({ x: 1150, y: 1950 })
    expect(result.floors[1]?.furniture[0]?.position).toEqual({ x: 1150, y: 1950 })
  })

  it('keeps a floor that holds none of the named pieces as the same object', () => {
    const ground = floorWith('ground', { furniture: [piece('f1')] })
    const upper = floorWith('upper', { furniture: [piece('f2')] })

    expect(translate(projectWith([ground, upper]), ['f2'], delta).floors[0]).toBe(ground)
  })

  it('returns the project it received when the id names no piece', () => {
    const project = projectWith([floorWith('ground', { furniture: [piece('f1')] })])

    expect(translate(project, ['missing'], delta)).toBe(project)
  })

  it('does not write to the project it receives', () => {
    const project = deepFreeze(projectWith([floorWith('ground', { furniture: [piece('f1')] })]))

    expect(() => translate(project, ['f1'], delta)).not.toThrow()
  })
})
