import { describe, expect, it } from 'vitest'
import { linePath, type Point, type WallSceneNode } from '../../core'
import { sampleWall } from './draw-plan-test-fixtures'
import { ring, sorted, stripWallsOf, type ClearSpan } from './face-strip-test-support'
import { wallFaceStrips, type FacePlace, type FaceStrip } from './wall-face-strips'

const SIDES = ['left', 'right'] as const

function wall(
  id: string,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
): WallSceneNode {
  return { ...sampleWall, id: `wall:${id}`, path: linePath({ x: x0, y: y0 }, { x: x1, y: y1 }) }
}

function stripsOf(walls: WallSceneNode[], clear: ClearSpan[] = [], toMm = 50): FaceStrip[] {
  return wallFaceStrips(stripWallsOf(walls, clear), { fromMm: 0, toMm }, () => true)
}

function ringsOn(strips: FaceStrip[], wallId: string, side: 'left' | 'right') {
  const onSide = strips.filter((strip) => strip.wallId === wallId && strip.side === side)
  return sorted(onSide.map((strip) => strip.ring))
}

const ringsOfAll = (strips: FaceStrip[]) => sorted(strips.map((strip) => strip.ring))

/** Whether the ring turns one way only, so that it neither crosses itself nor has a notch. */
function isConvex(corners: readonly Point[]): boolean {
  const turns = corners.map((corner, index) => {
    const next = corners[(index + 1) % corners.length]!
    const after = corners[(index + 2) % corners.length]!
    const turn = (next.x - corner.x) * (after.y - next.y) - (next.y - corner.y) * (after.x - next.x)
    return Math.sign(Math.round(turn))
  })
  return !(turns.includes(1) && turns.includes(-1))
}

describe('the strips of a wall with an opening', () => {
  /** Both sides of a 1000 mm wall along x, cut square at 300 and 700. */
  const STUBS = sorted([
    ring([0, 57], [300, 57], [300, 107], [0, 107]),
    ring([700, 57], [1000, 57], [1000, 107], [700, 107]),
    ring([0, -57], [300, -57], [300, -107], [0, -107]),
    ring([700, -57], [1000, -57], [1000, -107], [700, -107]),
  ])
  const lone = wall('a', [0, 0, 1000, 0])

  it('end square at each jamb and leave the clear span empty', () => {
    expect(ringsOfAll(stripsOf([lone], [{ wallId: 'a', from: 300, to: 700 }]))).toEqual(STUBS)
  })

  it('are also cut beside the sides where the caller asks, with nothing in the clear span', () => {
    const wanted = Object.assign(() => true, { cutsBeside: () => [500, 200] })
    const walls = stripWallsOf([lone], [{ wallId: 'a', from: 300, to: 700 }])

    const strips = wallFaceStrips(walls, { fromMm: 0, toMm: 50 }, wanted)

    expect(ringsOfAll(strips)).toEqual(
      sorted([
        ring([0, 57], [200, 57], [200, 107], [0, 107]),
        ring([200, 57], [300, 57], [300, 107], [200, 107]),
        ring([700, 57], [1000, 57], [1000, 107], [700, 107]),
        ring([0, -57], [200, -57], [200, -107], [0, -107]),
        ring([200, -57], [300, -57], [300, -107], [200, -107]),
        ring([700, -57], [1000, -57], [1000, -107], [700, -107]),
      ]),
    )
  })

  it('leave an open stretch of the wall empty in the same way', () => {
    const opened: WallSceneNode = { ...lone, openStretches: [{ from: 300, to: 700 }] }

    expect(ringsOfAll(stripsOf([opened]))).toEqual(STUBS)
  })

  it('are cut at the same place in a wall drawn from its end to its start', () => {
    // The clear span 100 to 400 from a start at x = 1000 is x from 600 to 900.
    const forward = stripsOf([lone], [{ wallId: 'a', from: 600, to: 900 }])
    const backward = stripsOf([wall('a', [1000, 0, 0, 0])], [{ wallId: 'a', from: 100, to: 400 }])

    expect(backward).toHaveLength(4)
    expect(ringsOfAll(backward)).toEqual(ringsOfAll(forward))
  })
})

describe('the strips of a stub between an inside corner and a jamb', () => {
  const corner = [wall('east', [0, 0, 1000, 0]), wall('north', [0, 0, 0, 1000])]

  it('keep the part of the miter on their side of a jamb that is nearer than the reach', () => {
    const strips = stripsOf(corner, [{ wallId: 'east', from: 107, to: 900 }], 53)

    expect(ringsOn(strips, 'east', 'left')).toEqual(
      sorted([
        ring([57, 57], [107, 57], [107, 107]),
        ring([900, 57], [1000, 57], [1000, 110], [900, 110]),
      ]),
    )
  })

  it('have five corners where the jamb cuts the miter between its two lines', () => {
    const strips = stripsOf(corner, [{ wallId: 'east', from: 0, to: 90 }], 53)

    expect(ringsOn(strips, 'east', 'left')).toEqual(
      sorted([ring([90, 57], [1000, 57], [1000, 110], [110, 110], [90, 90])]),
    )
  })
})

describe('the strips of a closet narrower than the two mitered ends of their reach', () => {
  const closet = [
    wall('south', [0, 0, 600, 0]),
    wall('east', [600, 0, 600, 600]),
    wall('north', [600, 600, 0, 600]),
    wall('west', [0, 600, 0, 0]),
  ]

  it('end in the point where the mitered ends cross, and no ring crosses itself', () => {
    const strips = stripsOf(closet, [], 425)
    const inner = strips.filter((strip) => strip.side === 'left')

    expect(ringsOn(strips, 'south', 'left')).toEqual(
      sorted([ring([57, 57], [543, 57], [300, 300])]),
    )
    expect(inner.map((strip) => strip.ring.length)).toEqual([3, 3, 3, 3])
    expect(strips.filter((strip) => !isConvex(strip.ring))).toEqual([])
  })

  it('are the two ends of that triangle beside a door in the middle', () => {
    const strips = stripsOf(closet, [{ wallId: 'south', from: 150, to: 450 }], 425)

    expect(ringsOn(strips, 'south', 'left')).toEqual(
      sorted([ring([57, 57], [150, 57], [150, 150]), ring([450, 57], [543, 57], [450, 150])]),
    )
  })

  it('are cut square at the jamb of a door beside a corner', () => {
    const strips = stripsOf(closet, [{ wallId: 'south', from: 0, to: 200 }], 425)

    expect(ringsOn(strips, 'south', 'left')).toEqual(
      sorted([ring([200, 57], [543, 57], [300, 300], [200, 200])]),
    )
  })
})

describe('the place of a strip along its authored wall', () => {
  function placesOn(walls: WallSceneNode[], wallId: string): number[] {
    return stripsOf(walls)
      .filter((strip) => strip.wallId === wallId && strip.side === 'left')
      .map((strip) => strip.alongMm)
      .sort((a, b) => a - b)
  }

  const stem = wall('stem', [1000, 0, 1000, 1000])

  it('is the middle of each edge of a wall that a tee splits', () => {
    expect(placesOn([wall('a', [0, 0, 3000, 0]), stem], 'a')).toEqual([500, 2000])
  })

  it('is measured from the other end when the wall is drawn the other way', () => {
    expect(placesOn([wall('a', [3000, 0, 0, 0]), stem], 'a')).toEqual([1000, 2500])
  })

  it('counts from the start of the whole wall on both sides of an earlier wall it covers', () => {
    const walls = [wall('first', [1000, 0, 2000, 0]), wall('second', [0, 0, 4000, 0])]

    expect(placesOn(walls, 'first')).toEqual([500])
    expect(placesOn(walls, 'second')).toEqual([500, 3000])
  })
})

describe('the sides that are wanted', () => {
  const lone = wall('a', [0, 0, 1000, 0])
  const door = [{ wallId: 'a', from: 300, to: 700 }]
  const stripWalls = stripWallsOf([lone], door)

  it('are asked for once for each edge side, also when an opening splits the edge', () => {
    const asked: FacePlace[] = []

    wallFaceStrips(stripWalls, { fromMm: 0, toMm: 50 }, (place) => {
      asked.push(place)
      return true
    })

    const places = asked.map(({ wallId, side, alongMm }) => ({ wallId, side, alongMm }))
    expect(places.sort((a, b) => a.side.localeCompare(b.side))).toEqual(
      SIDES.map((side) => ({ wallId: 'a', side, alongMm: 500 })),
    )
  })

  it('are the only sides that get strips', () => {
    const strips = wallFaceStrips(
      stripWalls,
      { fromMm: 0, toMm: 50 },
      (place) => place.side === 'right',
    )

    expect(strips.map((strip) => strip.side)).toEqual(['right', 'right'])
  })
})
