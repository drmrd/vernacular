import { describe, expect, it } from 'vitest'
import { sampleBay } from '../bay/bay-test-support'
import { createOpening, createWall } from '../model/factories'
import type { Opening } from '../model/types'
import { positionForWidth, roomOfOpening, type OpeningSurroundings } from './opening-room'

const WALL_ID = 'south'

// The wall is 5000 long and along neither plan axis.
const wall = createWall({ x: 1000, y: 1000 }, { x: 4000, y: 5000 }, { id: WALL_ID })

function opening(id: string, position: number, width = 800): Opening {
  return createOpening({ id, type: 'single-swing-door', hostWallId: WALL_ID, position, width })
}

const door = opening('door', 2000)

function surroundings(changes: Partial<OpeningSurroundings> = {}): OpeningSurroundings {
  return { walls: [wall], openings: [door], bays: [], ...changes }
}

describe('the free stretch that an opening stands in', () => {
  it('runs from one end of the wall to the other when nothing else is on it', () => {
    expect(roomOfOpening(door, surroundings())).toEqual({ from: 0, to: 5000 })
  })

  it('ends at the nearest opening and the nearest bay', () => {
    const openings = [door, opening('near', 1000), opening('far', 100, 100)]
    const bays = [sampleBay({ hostWallId: WALL_ID, position: 3500, width: 1000, depth: 300 })]

    expect(roomOfOpening(door, surroundings({ openings, bays }))).toEqual({ from: 1400, to: 3000 })
  })

  it('ends where the wall draws a neighbor stored past its end', () => {
    const openings = [door, opening('near', 7000)]

    expect(roomOfOpening(door, surroundings({ openings }))).toEqual({ from: 0, to: 4200 })
  })

  it('is measured from where the wall holds an opening stored past its end', () => {
    const openings = [opening('near', 1000)]

    expect(roomOfOpening(opening('door', 6000), surroundings({ openings }))).toEqual({
      from: 1400,
      to: 5000,
    })
  })
})

describe('the position of an opening for a new width', () => {
  it.each([
    { what: 'stays where the width fits', from: 2000, width: 3000, to: 2000 },
    { what: 'moves from the start of the wall', from: 2000, width: 4200, to: 2100 },
    { what: 'moves from the end of the wall', from: 4600, width: 1000, to: 4500 },
    { what: 'is the middle of a wall that the width fills', from: 2000, width: 5000, to: 2500 },
  ])('$what', ({ from, width, to }) => {
    expect(positionForWidth(opening('door', from), width, surroundings())).toBeCloseTo(to, 6)
  })

  it.each([
    { what: 'stays past the end of the wall', from: 6000, was: 800, width: 700, to: 6000 },
    { what: 'stays before the start of the wall', from: -500, was: 800, width: 700, to: -500 },
    {
      what: 'stays on a wall shorter than the opening',
      from: 4000,
      was: 6000,
      width: 3000,
      to: 4000,
    },
    { what: 'moves in from past the end of the wall', from: 6000, was: 800, width: 1000, to: 4500 },
    {
      what: 'moves in from before the start of the wall',
      from: -500,
      was: 800,
      width: 1000,
      to: 500,
    },
  ])('$what: stored at $from, width $was to $width', ({ from, was, width, to }) => {
    expect(positionForWidth(opening('door', from, was), width, surroundings())).toBeCloseTo(to, 6)
  })

  it('is none when only the stretch beyond a neighbor is long enough', () => {
    const openings = [door, opening('near', 3000)]

    expect(positionForWidth(door, 2700, surroundings({ openings }))).toBeNull()
  })

  it('is where it was when the wall is not known', () => {
    expect(positionForWidth(door, 9000, surroundings({ walls: [] }))).toBe(2000)
  })
})
