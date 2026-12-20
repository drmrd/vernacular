import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from './create-roof'
import { hasLineThrough, joinedLinesOf } from './joined-roof-lines-test-support'
import { oneStory } from './joined-roof-samples-test-support'
import type { RoofLine } from './roof-lines'

const PLATE_HEIGHT_MM = 2700
const BREAK_HEIGHT_MM = 2160
const UPPER_PITCH = 0.4
const GENTLE_LOWER_PITCH = 1.8
const STEEP_LOWER_PITCH = 2.4
const SOUTH_BREAK_Y_MM = BREAK_HEIGHT_MM / GENTLE_LOWER_PITCH
const NORTH_BREAK_Y_MM = 9000 - SOUTH_BREAK_Y_MM
const IN_BOTH_BODIES_X_MM = 7500
const RIDGE_Y_MM = 4500

/*
 * Both bodies have their gable ends east and west and are centered on y = 4500. The gentle one runs
 * from y = 0 to y = 9000, so its break is 1200 in (2160 over pitch 1.8). The steep one runs from
 * y = 300 to y = 8700 at pitch 2.4, so its break is 900 in, on the same y = 1200. Both break at
 * 4860 and rise from there at 0.4, so they share their upper planes. At the break the surface falls
 * away at 1.8 to the south and rises at 0.4 to the north: a break, not a ridge.
 */
function gableEndedBody(
  id: string,
  { west, east, south, north }: { west: number; east: number; south: number; north: number },
  lowerPitch: number,
): Roof {
  return createRoof({
    id,
    edges: [
      { id: 'south', start: { x: west, y: south }, kind: 'eave' },
      { id: 'east', start: { x: east, y: south }, kind: 'gable' },
      { id: 'north', start: { x: east, y: north }, kind: 'eave' },
      { id: 'west', start: { x: west, y: north }, kind: 'gable' },
    ],
    pitch: lowerPitch,
    overhang: 0,
    rakeOverhang: 0,
    plateHeight: PLATE_HEIGHT_MM,
    profile: { breaks: [{ height: BREAK_HEIGHT_MM, pitchAbove: UPPER_PITCH }] },
  })
}

const gentle = (): Roof =>
  gableEndedBody('gentle', { west: 0, east: 12000, south: 0, north: 9000 }, GENTLE_LOWER_PITCH)
const steep = (): Roof =>
  gableEndedBody('steep', { west: 3000, east: 15000, south: 300, north: 8700 }, STEEP_LOWER_PITCH)

function linesOfBoth(roofs: Roof[]): RoofLine[] {
  const project = oneStory(roofs)
  return roofs.flatMap(({ id }) => joinedLinesOf(project, id))
}

function pointOnBreak(y: number): Point {
  return { x: IN_BOTH_BODIES_X_MM, y }
}

const ORDERS: [string, () => Roof[]][] = [
  ['the steeper body first', () => [steep(), gentle()]],
  ['the gentler body first', () => [gentle(), steep()]],
]

describe.each(ORDERS)('two bodies with a shared upper plane, with %s', (_order, makeRoofs) => {
  const lines = linesOfBoth(makeRoofs())

  it('names the line across their joint at each break a break, not a ridge', () => {
    for (const y of [SOUTH_BREAK_Y_MM, NORTH_BREAK_Y_MM]) {
      expect(hasLineThrough(lines, 'ridge', pointOnBreak(y))).toBe(false)
      expect(hasLineThrough(lines, 'break', pointOnBreak(y))).toBe(true)
    }
  })

  it('still names the line where the upper planes meet a ridge', () => {
    const onRidge = pointOnBreak(RIDGE_Y_MM)

    expect(hasLineThrough(lines, 'ridge', onRidge)).toBe(true)
    expect(hasLineThrough(lines, 'break', onRidge)).toBe(false)
  })
})
