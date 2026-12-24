import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, type Point } from '../../core'

import {
  GROUND,
  STACK_CENTER,
  STACK_SIZE_MM,
  UPPER,
  UPPER_ELEVATION_MM,
  houseOf,
  upwardHits,
  viewOf,
} from './chimney-base-face-scene-test-support'

const ROOM_WIDTH_MM = 6000
const INSET_MM = 50

describe('a stack based on a floor whose elevation is the ceiling height of the floor below', () => {
  const house = houseOf(
    [
      { id: GROUND, elevation: 0, width: ROOM_WIDTH_MM, ceiling: UPPER_ELEVATION_MM },
      { id: UPPER, elevation: UPPER_ELEVATION_MM, width: ROOM_WIDTH_MM },
    ],
    UPPER,
  )
  const view = viewOf(deriveSceneGraph(house))
  const half = STACK_SIZE_MM / 2 - INSET_MM
  const probes: Point[] = [
    STACK_CENTER,
    { x: STACK_CENTER.x - half, y: STACK_CENTER.y - half },
    { x: STACK_CENTER.x + half, y: STACK_CENTER.y + half },
  ]

  it.each(probes)(
    'shows the ceiling of the room below and not the stack from under it at $x, $y',
    (probe) => {
      const hits = upwardHits(view, probe, UPPER_ELEVATION_MM)
      const ceiling = hits.find((hit) => hit.surface === 'room-ceiling')
      const stack = hits.find((hit) => hit.ofStack)

      expect(ceiling).toBeDefined()
      expect(stack).toBeDefined()
      expect(ceiling!.distance).toBeLessThan(stack!.distance)
      expect(hits[0]).toBe(ceiling)
    },
  )
})
