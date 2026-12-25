import { describe, expect, it } from 'vitest'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { createDimension, createFloor, createWall } from '../model/factories'
import type { Dimension, Floor, Point, Wall } from '../model/types'
import type { ClipboardSnapshot } from './clipboard'
import { freePasteOffset } from './paste-offset'

const STEP: Point = { x: 300, y: 300 }
const LENGTH = 500

/** Where the copied element lies once it is moved by `steps` steps; zero is the original place. */
function ends(steps: number): { start: Point; end: Point } {
  const start = { x: STEP.x * steps, y: STEP.y * steps }
  return { start, end: { x: start.x + LENGTH, y: start.y } }
}

function wallBetween(start: Point, end: Point): Wall {
  return createWall(start, end)
}

function wallAt(steps: number): Wall {
  const { start, end } = ends(steps)
  return wallBetween(start, end)
}

function dimensionAt(steps: number): Dimension {
  return createDimension(ends(steps))
}

function floorWith(walls: Wall[], dimensions: Dimension[] = []): Floor {
  return { ...createFloor('Ground', { walls }), dimensions }
}

function copyOf(walls: Wall[], dimensions: Dimension[] = []): ClipboardSnapshot {
  return { walls, openings: [], dimensions }
}

const oneWall = copyOf([wallAt(0)])

function offsetOf(steps: number): Point {
  return { x: STEP.x * steps, y: STEP.y * steps }
}

describe('freePasteOffset', () => {
  it('gives one step on a floor with nothing on it', () => {
    expect(freePasteOffset(oneWall, floorWith([]), STEP)).toEqual(offsetOf(1))
  })

  it.each([
    { held: [0, 1], free: 2 },
    { held: [0, 1, 2], free: 3 },
    { held: [0, 1, 3], free: 2 },
  ])('gives step $free when walls lie at steps $held', ({ held, free }) => {
    const floor = floorWith(held.map(wallAt))

    expect(freePasteOffset(oneWall, floor, STEP)).toEqual(offsetOf(free))
  })

  it('counts a wall drawn from the other end of the place as taken', () => {
    const { start, end } = ends(1)
    const floor = floorWith([wallBetween(end, start)])

    expect(freePasteOffset(oneWall, floor, STEP)).toEqual(offsetOf(2))
  })

  it('counts a wall within the length tolerance of the place as taken', () => {
    const { start, end } = ends(1)
    const nudge = LENGTH_TOLERANCE_MM / 2
    const floor = floorWith([wallBetween({ x: start.x + nudge, y: start.y }, end)])

    expect(freePasteOffset(oneWall, floor, STEP)).toEqual(offsetOf(2))
  })

  it('does not count a wall that ends a millimeter from the place', () => {
    const { start, end } = ends(1)
    const floor = floorWith([wallBetween(start, { x: end.x + 1, y: end.y })])

    expect(freePasteOffset(oneWall, floor, STEP)).toEqual(offsetOf(1))
  })

  it('does not count a wall that crosses the place or shares only one end of it', () => {
    const { start, end } = ends(1)
    const crossing = wallBetween({ x: start.x + 100, y: 0 }, { x: start.x + 100, y: 600 })
    const sharingStart = wallBetween(start, { x: start.x, y: start.y + LENGTH })
    const sharingEnd = wallBetween(end, { x: end.x, y: end.y + LENGTH })
    const floor = floorWith([crossing, sharingStart, sharingEnd])

    expect(freePasteOffset(oneWall, floor, STEP)).toEqual(offsetOf(1))
  })

  it('moves a dimension alone past the copy that an earlier paste left', () => {
    const floor = floorWith([], [dimensionAt(0), dimensionAt(1)])

    const offset = freePasteOffset(copyOf([], [dimensionAt(0)]), floor, STEP)

    expect(offset).toEqual(offsetOf(2))
  })

  it('moves the whole copy when only one of its walls would land on a wall', () => {
    const second = wallBetween({ x: 0, y: 1000 }, { x: LENGTH, y: 1000 })
    const secondAtOneStep = wallBetween({ x: 300, y: 1300 }, { x: 800, y: 1300 })
    const floor = floorWith([wallAt(0), second, secondAtOneStep])

    const offset = freePasteOffset(copyOf([wallAt(0), second]), floor, STEP)

    expect(offset).toEqual(offsetOf(2))
  })
})
