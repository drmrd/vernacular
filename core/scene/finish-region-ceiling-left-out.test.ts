// What the covers of a ceiling leave out: pieces, strips, parts, regions, and rooms with nothing.

import { describe, expect, it } from 'vitest'
import { rotatePoint } from '../geometry/point'
import { ceilingCovers, finishRegionRef } from '../index'
import type { FinishRegionPart } from '../model/finish-regions'
import type { Point } from '../model/types'
import {
  border,
  ceiling,
  ceilingPieces,
  expectFilled,
  loopWalls,
  pointOn,
  rect,
  roomInput,
  together,
} from './finish-region-ceiling-covers-test-support'
import {
  LEFT,
  alongSpans,
  atCenter,
  atEnd,
  atStart,
  band,
  houseInput,
  side,
} from './finish-region-covers-test-support'
import { illFormed } from './finish-region-pieces-test-support'
import { HOUSE_WALLS, wall } from './outdoor-faces-test-support'

const SOUTH = side('south', 'left')
const NORTH = side('north', 'left')

const HOUSE_ANGLE = (33 * Math.PI) / 180
const turn = (point: Point) => rotatePoint(point, { x: 0, y: 0 }, HOUSE_ANGLE)

describe('ceilingCovers', () => {
  it('has no empty piece for a part of the room that an outline does not reach', () => {
    const walls = loopWalls({
      south: { x: 0, y: 0 },
      east: { x: 6000, y: 0 },
      step: { x: 6000, y: 2000 },
      rise: { x: 3000, y: 2000 },
      north: { x: 3000, y: 4000 },
      west: { x: 0, y: 4000 },
    })
    const corners = [
      pointOn(SOUTH, atEnd(500), 100),
      pointOn(SOUTH, atEnd(100), 100),
      pointOn(SOUTH, atEnd(100), 400),
      pointOn(SOUTH, atEnd(500), 400),
    ]
    const part: FinishRegionPart = { kind: 'ceiling-outline', corners }

    const pieces = ceilingPieces(roomInput([ceiling(part)], walls))

    expect(illFormed(pieces)).toEqual([])
    expectFilled(pieces, rect([5450, 5850], [150, 450]))
  })

  it('takes no corner for a strip from a stretch of a face that a span does not reach', () => {
    const walls = [...HOUSE_WALLS, wall('stub', { x: 3000, y: 0 }, { x: 3000, y: 2000 })]
    const westOfStub = { ...SOUTH, from: atCenter(-2000), to: atCenter(-1000) }
    const run = alongSpans(westOfStub, side('stub', 'right'))

    const pieces = ceilingPieces(roomInput([ceiling(border(450, run))], walls, HOUSE_WALLS))

    expectFilled(pieces, together(rect([1000, 2000], [50, 500]), rect([3050, 3500], [50, 2000])))
  })

  it('has no cover for an outline with one corner on a side that faces outdoors', () => {
    const corners = [
      pointOn(SOUTH, atStart(600), 600),
      pointOn(SOUTH, atEnd(600), 600),
      pointOn(NORTH, atStart(600), 600),
      pointOn(NORTH, atEnd(600), 600),
      pointOn(side('west', 'right'), atCenter(0), 600),
    ]
    const part: FinishRegionPart = { kind: 'ceiling-outline', corners }

    expect(ceilingCovers(roomInput([ceiling(part)]))).toEqual([])
  })

  it('has no cover for a line between two names of one corner in a house that stands at an angle', () => {
    const walls = HOUSE_WALLS.map((each) => ({
      ...each,
      start: turn(each.start),
      end: turn(each.end),
    }))
    const line = {
      from: pointOn(SOUTH, atEnd(0)),
      to: pointOn(side('east', 'left'), atStart(0)),
    }
    const part: FinishRegionPart = { kind: 'ceiling-side', lines: [line] }

    expect(ceilingPieces(roomInput([ceiling(part)], walls))).toEqual([])
  })

  it('leaves out a region with nothing on the ceiling, and a room with no cover', () => {
    const cornice = { id: 'cornice', scope: LEFT, parts: [border()] }
    const input = houseInput({ regions: [cornice, band('wainscot', LEFT)] })

    const rooms = ceilingCovers(input)

    expect(rooms.map(({ covers }) => covers.map(({ surface }) => surface))).toEqual([
      [finishRegionRef(cornice)],
    ])
  })
})
