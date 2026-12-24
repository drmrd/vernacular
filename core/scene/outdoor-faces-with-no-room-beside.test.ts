import { describe, expect, it } from 'vitest'
import type { Wall } from '../model/types'
import { outdoorFaces } from './outdoor-faces'
import {
  DEPTH_MM,
  HOUSE_FACES,
  HOUSE_WALLS,
  faceLines,
  facesOf,
  geometryWithRecord,
  ringWalls,
  roomRecord,
  wall,
} from './outdoor-faces-test-support'

const RING_IDS = ['ring-south', 'ring-east', 'ring-north', 'ring-west']
const RING_WALLS: readonly Wall[] = ringWalls('ring', { x: 2000, y: 1000 }, { x: 4000, y: 3000 })

const facesWith = (...added: readonly Wall[]): string[] => facesOf([...HOUSE_WALLS, ...added])

const houseFacesAnd = (...lines: readonly string[]): string[] => [...HOUSE_FACES, ...lines].sort()

describe('outdoorFaces of a wall outside every roofed room', () => {
  it('lie on both sides of a garden wall', () => {
    const garden = wall('garden', { x: 1000, y: 9000 }, { x: 5000, y: 9000 })

    expect(facesWith(garden)).toEqual(
      houseFacesAnd('garden left 0 to 4000', 'garden right 0 to 4000'),
    )
  })

  it('lie on both sides of a wall that runs from the house to a second house', () => {
    const link = wall('link', { x: 6000, y: 2000 }, { x: 9000, y: 2000 })
    const second = ringWalls('second', { x: 9000, y: 0 }, { x: 12000, y: DEPTH_MM })

    expect(facesWith(link, ...second)).toEqual(
      houseFacesAnd(
        'link left 0 to 3000',
        'link right 0 to 3000',
        'second-east right 0 to 4000',
        'second-north right 0 to 3000',
        'second-south right 0 to 3000',
        'second-west right 0 to 4000',
      ),
    )
  })

  it('lie on both sides of only the part of a wall that runs out of the house', () => {
    const spur = wall('spur', { x: 3000, y: 2000 }, { x: 3000, y: -2000 })

    expect(facesWith(spur)).toEqual(
      houseFacesAnd('spur left 2000 to 4000', 'spur right 2000 to 4000'),
    )
  })

  it('lie on both sides of the parts of a wall that pass the ends of a wall on its line', () => {
    const fence = wall('fence', { x: -3000, y: 0 }, { x: 9000, y: 0 })

    expect(facesWith(fence)).toEqual(
      houseFacesAnd(
        'fence left 0 to 3000',
        'fence left 9000 to 12000',
        'fence right 0 to 3000',
        'fence right 9000 to 12000',
      ),
    )
  })

  it('lie on both sides of a wall that ends free in a courtyard', () => {
    const screen = wall('screen', { x: 2000, y: 2000 }, { x: 3000, y: 2000 })
    const record = roomRecord([...RING_IDS, 'screen'], { purpose: 'courtyard' })

    const geometry = geometryWithRecord([...HOUSE_WALLS, ...RING_WALLS, screen], record)

    expect(faceLines(outdoorFaces(geometry))).toEqual(
      houseFacesAnd(
        'ring-east left 0 to 2000',
        'ring-north left 0 to 2000',
        'ring-south left 0 to 2000',
        'ring-west left 0 to 2000',
        'screen left 0 to 1000',
        'screen right 0 to 1000',
      ),
    )
  })

  it('lie on both sides of each wall of a house that no fourth wall closes', () => {
    expect(facesOf(HOUSE_WALLS.slice(0, 3))).toEqual([
      'east left 0 to 4000',
      'east right 0 to 4000',
      'north left 0 to 6000',
      'north right 0 to 6000',
      'south left 0 to 6000',
      'south right 0 to 6000',
    ])
  })
})

describe('outdoorFaces of a wall inside a roofed room', () => {
  const stub = wall('stub', { x: 3000, y: 0 }, { x: 3000, y: 2000 })
  const stubOutsideRing = wall('outer-stub', { x: 2000, y: 2000 }, { x: 1000, y: 2000 })
  const stubInsideRing = wall('inner-stub', { x: 4000, y: 2000 }, { x: 3000, y: 2000 })
  const spanToRing = wall('span', { x: 0, y: 2000 }, { x: 2000, y: 2000 })

  it.each([
    ['a stub', [stub]],
    [
      'a ring with a stub on each side of its walls',
      [...RING_WALLS, stubOutsideRing, stubInsideRing],
    ],
    ['a wall from a wall of the house to a ring', [...RING_WALLS, spanToRing]],
  ])('have nothing for %s', (_, added) => {
    expect(facesWith(...added)).toEqual(HOUSE_FACES)
  })

  it('have nothing for a stub that the stored outline of its room leaves out', () => {
    const outlineEastOfStub = [
      { x: 3100, y: 50 },
      { x: 5950, y: 50 },
      { x: 5950, y: 3950 },
      { x: 3100, y: 3950 },
    ]
    const record = roomRecord(['south', 'east', 'north', 'west', 'stub'], {
      customPolygon: outlineEastOfStub,
    })

    const geometry = geometryWithRecord([...HOUSE_WALLS, stub], record)

    expect(faceLines(outdoorFaces(geometry))).toEqual(HOUSE_FACES)
  })
})
