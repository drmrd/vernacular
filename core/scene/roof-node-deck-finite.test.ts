import { describe, expect, it } from 'vitest'
import { createFloor } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from '../roof/create-roof'
import { roofSceneNode } from './roof-scene-node'

const floor = createFloor('Ground', { id: 'f1', elevation: 0, defaultCeilingHeight: 2438 })

const PITCH = 1
const PLATE_HEIGHT_MM = 3000
/**
 * Both outlines have an inscribed circle wider than 2000 mm, so the lower planes, at pitch 1, rise
 * past 1000 mm before they meet, and a deck at a break of 1000 mm exists.
 */
const BREAK_HEIGHT_MM = 1000

const TRIANGLE: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 5000, y: 8000 },
]
const TRAPEZOID: Point[] = [
  { x: 0, y: 0 },
  { x: 10000, y: 0 },
  { x: 8000, y: 6000 },
  { x: 2000, y: 6000 },
]

function deckRoofOn(corners: Point[]): Roof {
  return createRoof({
    id: 'deck-roof',
    edges: corners.map((start, index) => ({ id: `side-${index}`, start })),
    pitch: PITCH,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: PLATE_HEIGHT_MM,
    profile: { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: 0 }] },
  })
}

function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value]
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(numbersIn)
  return []
}

describe('the roof scene node of a roof with a deck over a triangle or a trapezoid', () => {
  it.each([
    ['a triangle', TRIANGLE],
    ['a trapezoid', TRAPEZOID],
  ])('holds only finite numbers for %s', (_name, corners) => {
    const node = roofSceneNode(deckRoofOn(corners), floor)

    expect(node.planes.length).toBeGreaterThan(0)
    expect(numbersIn(node).filter((number) => !Number.isFinite(number))).toStrictEqual([])
  })
})
