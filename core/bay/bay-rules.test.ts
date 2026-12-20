import { describe, expect, it } from 'vitest'
import type { Bay } from '../model/bay'
import { bayFacets } from './bay-facets'
import { BAY_MESSAGES } from './bay-messages'
import { checkBaySize } from './bay-rules'
import { sampleBay, sampleBoxBay } from './bay-test-support'

const WALL = { start: { x: 0, y: 0 }, end: { x: 8000, y: 0 }, thickness: 150 }

function refusal(overrides: Partial<Bay>): string | undefined {
  return checkBaySize(sampleBay(overrides), WALL)
}

function boxRefusal(overrides: Partial<Bay>): string | undefined {
  return checkBaySize(sampleBoxBay(overrides), WALL)
}

describe('the size rules of a bay', () => {
  it('accept the sample bay', () => {
    expect(checkBaySize(sampleBay(), WALL)).toBeUndefined()
  })

  it('give every refusal a message of its own that is not empty', () => {
    const messages = Object.values(BAY_MESSAGES)

    expect(messages.length).toBeGreaterThanOrEqual(5)
    expect(messages.every((message) => message.length > 0)).toBe(true)
    expect(new Set(messages).size).toBe(messages.length)
  })
})

describe('the fit of a bay on its wall', () => {
  it('accepts a bay whose ends lie one wall thickness from the ends of the wall', () => {
    expect(refusal({ position: 1350 })).toBeUndefined()
    expect(refusal({ position: 6650 })).toBeUndefined()
  })

  it('refuses a bay that comes closer than one wall thickness to the start of the wall', () => {
    expect(refusal({ position: 1349 })).toBe(BAY_MESSAGES.notOnTheWall)
  })

  it('refuses a bay that comes closer than one wall thickness to the end of the wall', () => {
    expect(refusal({ position: 6651 })).toBe(BAY_MESSAGES.notOnTheWall)
  })

  it('measures along a wall that is not a multiple of 90 degrees', () => {
    const slanted = { start: { x: 0, y: 0 }, end: { x: 3000, y: 4000 }, thickness: 150 }

    expect(checkBaySize(sampleBay({ position: 1349 }), slanted)).toBe(BAY_MESSAGES.notOnTheWall)
    expect(checkBaySize(sampleBay({ position: 2500 }), slanted)).toBeUndefined()
  })
})

describe('the least width and depth of a bay', () => {
  it('accepts a box bay 600 wide and 150 deep', () => {
    expect(boxRefusal({ width: 600, depth: 150 })).toBeUndefined()
  })

  it('refuses a bay narrower than 600', () => {
    expect(boxRefusal({ width: 599, depth: 150 })).toBe(BAY_MESSAGES.widthTooSmall)
  })

  it('refuses a bay shallower than 150', () => {
    expect(boxRefusal({ width: 1800, depth: 149 })).toBe(BAY_MESSAGES.depthTooSmall)
  })
})

describe('the front of a canted bay', () => {
  it('is what two sides of different angles leave of the width, as the facets are laid out', () => {
    const bay = sampleBay({ endSideAngle: 60 })
    const [, front] = bayFacets(bay, WALL)

    expect(front && front.end.x - front.start.x).toBeCloseTo(1453.59, 2)
    expect(checkBaySize(bay, WALL)).toBeUndefined()
  })

  it('accepts a front that stays at least 300 long after both sides are taken', () => {
    expect(refusal({ depth: 1000 })).toBeUndefined()
  })

  it('refuses a front that is shorter than 300', () => {
    expect(refusal({ depth: 1100 })).toBe(BAY_MESSAGES.frontTooShort)
  })

  it('takes the end side angle into account', () => {
    expect(refusal({ width: 1800, depth: 800, endSideAngle: 60 })).toBeUndefined()
    expect(refusal({ width: 1500, depth: 800, endSideAngle: 60 })).toBe(BAY_MESSAGES.frontTooShort)
  })
})

describe('the side angles of a canted bay', () => {
  it('accept 15 and 89 degrees', () => {
    expect(refusal({ depth: 150, sideAngle: 15 })).toBeUndefined()
    expect(refusal({ depth: 150, sideAngle: 89 })).toBeUndefined()
  })

  it('refuse an angle below 15 or above 89', () => {
    expect(refusal({ depth: 150, sideAngle: 14 })).toBe(BAY_MESSAGES.sideAngleOutOfRange)
    expect(refusal({ depth: 150, sideAngle: 90 })).toBe(BAY_MESSAGES.sideAngleOutOfRange)
  })

  it('refuse an end side angle out of range', () => {
    expect(refusal({ depth: 150, endSideAngle: 95 })).toBe(BAY_MESSAGES.sideAngleOutOfRange)
  })

  it('are left alone for a box bay, which stands square', () => {
    expect(refusal({ type: 'box-bay', width: 1800, depth: 450, sideAngle: 10 })).toBeUndefined()
  })
})
