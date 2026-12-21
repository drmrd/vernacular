import { describe, expect, it, vi } from 'vitest'
import { createFloor } from '../model/factories'
import type { Floor } from '../model/types'
import { cachedByFloorFields, type FloorFields } from './floor-fields'
import { deriveWallNode } from './scene-graph'

const NEW_CEILING_HEIGHT_MM = 3500

interface Source {
  readonly label: string
}

const SOURCE: Source = { label: 'a wall' }

function recordingDerive() {
  return vi.fn((floor: FloorFields<'id' | 'defaultCeilingHeight'>, source: Source) => ({
    floorId: floor.id,
    height: floor.defaultCeilingHeight,
    label: source.label,
  }))
}

function ground(): Floor {
  return createFloor('Ground', { id: 'floor-ground' })
}

describe('a node cached by the fields of its floor', () => {
  it('is the same node, derived once, for the same source and the same field values', () => {
    const derive = recordingDerive()
    const cached = cachedByFloorFields(['id', 'defaultCeilingHeight'], derive)
    const floor = ground()

    const first = cached(floor, SOURCE)
    const second = cached({ ...floor }, SOURCE)

    expect(second).toBe(first)
    expect(derive).toHaveBeenCalledTimes(1)
  })

  it('is derived again, from the new value, when a listed field changes', () => {
    const derive = recordingDerive()
    const cached = cachedByFloorFields(['id', 'defaultCeilingHeight'], derive)
    const floor = ground()
    const first = cached(floor, SOURCE)

    const second = cached({ ...floor, defaultCeilingHeight: NEW_CEILING_HEIGHT_MM }, SOURCE)

    expect(second).not.toBe(first)
    expect(second.height).toBe(NEW_CEILING_HEIGHT_MM)
    expect(derive).toHaveBeenCalledTimes(2)
  })

  it('is the same node when a field that is not listed changes', () => {
    const derive = recordingDerive()
    const cached = cachedByFloorFields(['id', 'defaultCeilingHeight'], derive)
    const floor = ground()
    const first = cached(floor, SOURCE)

    const second = cached({ ...floor, name: 'Parlor floor', elevation: 900 }, SOURCE)

    expect(second).toBe(first)
    expect(derive).toHaveBeenCalledTimes(1)
  })

  it('is derived again for another source object', () => {
    const derive = recordingDerive()
    const cached = cachedByFloorFields(['id', 'defaultCeilingHeight'], derive)
    const floor = ground()
    const first = cached(floor, SOURCE)

    const second = cached(floor, { ...SOURCE })

    expect(second).not.toBe(first)
    expect(derive).toHaveBeenCalledTimes(2)
  })

  it('is derived from an object that holds only the listed fields', () => {
    const derive = recordingDerive()
    const cached = cachedByFloorFields(['id', 'defaultCeilingHeight'], derive)

    cached(ground(), SOURCE)

    const [received] = derive.mock.calls[0] ?? []
    expect(Object.keys(received ?? {}).sort()).toEqual(['defaultCeilingHeight', 'id'])
  })

  it('refuses to cache a derivation by fewer fields than it reads', () => {
    // @ts-expect-error a wall node reads the ceiling height, which this key does not compare
    cachedByFloorFields(['id'], deriveWallNode)

    expect(true).toBe(true)
  })
})
