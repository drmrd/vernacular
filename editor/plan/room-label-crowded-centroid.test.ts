import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  GROUND,
  rectangleWalls,
  stackAt,
  WIDE_ROOM,
  wallsAround,
} from '../../core/scene/room-cut-test-support'
import {
  areaTextOf,
  LINE_OFFSET_PX,
  linesOffTheFloor,
  paintedLines,
  roomWithin,
} from './room-label-floor-test-support'
import { worldToScreen, type Viewport } from './viewport'

const DEFAULT_VIEWPORT: Viewport = { scale: 0.08 }
const PROBE: Point = { x: 500, y: 500 }

/** A 5 m square without a 3 m corner, so the centroid is just inside the reentrant corner. */
const L_OUTLINE: Point[] = [
  { x: 0, y: 0 },
  { x: 5000, y: 0 },
  { x: 5000, y: 2000 },
  { x: 2000, y: 2000 },
  { x: 2000, y: 5000 },
  { x: 0, y: 5000 },
]

const CROWDED_L_ROOM = {
  shape: 'L room with its centroid beside the inner corner',
  room: { ...roomWithin(wallsAround('ell', L_OUTLINE), [], PROBE), name: 'Living room' },
  centroid: { x: 1937.5, y: 1937.5 },
  freePoint: { x: 1000, y: 3443 },
  zoomThatFitsAtCentroid: 3,
}

/** A zoom at which the floor at the centroid of the L room holds its name and not its area. */
const NAME_ONLY_AT_CENTROID_SCALE = 1.5

/** Rooms whose centroid is on the floor, but with a wall or a stack close beside it. */
const CROWDED_ROOMS = [
  CROWDED_L_ROOM,
  {
    shape: 'room with a stack beside its centroid',
    room: {
      ...roomWithin(
        rectangleWalls(GROUND, { x: 0, y: 0 }, WIDE_ROOM),
        [stackAt({ x: 3450, y: 2000 })],
        PROBE,
      ),
      name: 'Parlor',
    },
    centroid: { x: 3000, y: 2000 },
    freePoint: { x: 1601, y: 2000 },
    zoomThatFitsAtCentroid: 0.3,
  },
]

function twoLinesAt(anchor: Point, lines: readonly string[], viewport: Viewport) {
  const { x, y } = worldToScreen(anchor, viewport)
  return [y - LINE_OFFSET_PX, y + LINE_OFFSET_PX].map((lineY, index) =>
    expect.objectContaining({
      text: lines[index],
      x: expect.closeTo(x),
      y: expect.closeTo(lineY),
    }),
  )
}

describe('the plan label of a room with a crowded centroid', () => {
  it.each(CROWDED_ROOMS)(
    'shows the name and the area on free floor at the default zoom ($shape)',
    ({ room, freePoint }) => {
      const painted = paintedLines(room, DEFAULT_VIEWPORT)

      expect(painted).toEqual(
        twoLinesAt(freePoint, [room.name, areaTextOf(room)], DEFAULT_VIEWPORT),
      )
      expect(linesOffTheFloor(room, DEFAULT_VIEWPORT)).toEqual([])
    },
  )

  it('moves to free floor for both lines when the centroid holds only the name', () => {
    const { room, freePoint } = CROWDED_L_ROOM
    const viewport = { scale: NAME_ONLY_AT_CENTROID_SCALE }

    const painted = paintedLines(room, viewport)

    expect(painted).toEqual(twoLinesAt(freePoint, [room.name, areaTextOf(room)], viewport))
    expect(linesOffTheFloor(room, viewport)).toEqual([])
  })

  it.each(CROWDED_ROOMS)(
    'stays at the centroid at a zoom where both lines fit there ($shape)',
    ({ room, centroid, zoomThatFitsAtCentroid }) => {
      const viewport = { scale: zoomThatFitsAtCentroid }

      const painted = paintedLines(room, viewport)

      expect(painted).toEqual(twoLinesAt(centroid, [room.name, areaTextOf(room)], viewport))
    },
  )
})
