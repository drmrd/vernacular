import { describe, expect, it } from 'vitest'

import type { Point, WallFootprint } from '../index'
import { wallFaceOffsets } from '../index'
import {
  ORIGIN,
  THIN,
  at,
  laidOut,
  linesBeside,
  tenth,
  type DrawnWall,
} from './wall-face-offsets-test-support'

const REACH_MM = 53

/** A wall that leaves the origin: its direction in degrees, its thickness, and its length. */
type LeavingWall = readonly [degrees: number, thickness: number, length: number]

const LAYOUTS: readonly { name: string; walls: readonly LeavingWall[] }[] = [
  {
    name: 'a sharp corner of a thick and a thin wall',
    walls: [
      [0, 450, 2000],
      [45, THIN, 2000],
    ],
  },
  {
    name: 'a right angle',
    walls: [
      [0, 450, 2000],
      [90, THIN, 2000],
    ],
  },
  {
    name: 'a slight bend',
    walls: [
      [0, 450, 2000],
      [160, THIN, 2000],
    ],
  },
  {
    name: 'a slanted tee',
    walls: [
      [0, 450, 2000],
      [180, 450, 2000],
      [45, THIN, 2000],
    ],
  },
  {
    name: 'a tee of three thicknesses',
    walls: [
      [0, 450, 2000],
      [180, 231, 2000],
      [60, THIN, 2000],
    ],
  },
  {
    name: 'three walls with a painted core',
    walls: [
      [145, 450, 2000],
      [200, THIN, 2000],
      [350, 330, 2000],
    ],
  },
  {
    name: 'a short stub with a free end',
    walls: [
      [0, 450, 2000],
      [180, 450, 2000],
      [70, 450, 300],
    ],
  },
]

interface Pose {
  turnDegrees: number
  isReversed: boolean
}

const DRAWN: Pose = { turnDegrees: 0, isReversed: false }

function onCircle(degrees: number, radius: number): Point {
  const radians = (degrees * Math.PI) / 180
  return at(radius * Math.cos(radians), radius * Math.sin(radians))
}

/** The corners of the lines beside each wall, along and across the wall as it leaves the origin. */
function cornersByWall(walls: readonly LeavingWall[], pose: Pose): Record<string, string[]> {
  const drawn = walls.map(([degrees, thickness, length], index): DrawnWall => {
    const far = onCircle(degrees + pose.turnDegrees, length)
    const [start, end] = pose.isReversed ? [far, ORIGIN] : [ORIGIN, far]
    return { id: String(index), start, end, thickness }
  })
  const { graph, thickness } = laidOut(pose.isReversed ? drawn.reverse() : drawn)
  const lines = wallFaceOffsets(graph, thickness, REACH_MM)
  const inFrameOf = (degrees: number, { x, y }: Point): string => {
    const out = onCircle(degrees + pose.turnDegrees, 1)
    return `${tenth(x * out.x + y * out.y)}, ${tenth(y * out.x - x * out.y)}`
  }
  return Object.fromEntries(
    graph.edges.map(({ wallId }, index) => {
      const { aPlus, aMinus, bPlus, bMinus } = lines[index] as WallFootprint
      const [degrees] = walls[Number(wallId)] as LeavingWall
      const corners = [aPlus, aMinus, bPlus, bMinus].map((corner) => inFrameOf(degrees, corner))
      return [wallId, corners.sort()]
    }),
  )
}

describe('wallFaceOffsets in any direction', () => {
  it.each(LAYOUTS)('gives the same lines for $name when it is turned', ({ walls }) => {
    const expected = cornersByWall(walls, DRAWN)

    for (const turnDegrees of [37, 90, 211]) {
      expect(cornersByWall(walls, { turnDegrees, isReversed: false })).toEqual(expected)
    }
  })

  it.each(LAYOUTS)('gives the same lines for $name when it is drawn backward', ({ walls }) => {
    expect(cornersByWall(walls, { turnDegrees: 37, isReversed: true })).toEqual(
      cornersByWall(walls, DRAWN),
    )
  })
})

describe('wallFaceOffsets where a partition ends buried in a thick wall', () => {
  const lines = linesBeside(
    [
      { id: 'through', start: at(-1000, 0), end: at(1000, 0), thickness: 450 },
      { id: 'partition', start: at(0, 1000), end: at(0, -30), thickness: THIN },
    ],
    REACH_MM,
  )

  it('gives the buried end no line', () => {
    expect(lines('partition', at(0, -30))).toEqual({
      aPlus: ORIGIN,
      aMinus: ORIGIN,
      bPlus: ORIGIN,
      bMinus: ORIGIN,
    })
  })

  it('runs the line on the far side of the thick wall straight on', () => {
    expect(lines('through', at(-1000, 0)).bMinus).toEqual(at(0, -278))
    expect(lines('through', at(1000, 0)).aMinus).toEqual(at(0, -278))
  })

  it('starts the lines of the partition on the face of the thick wall', () => {
    const { bPlus, bMinus } = lines('partition', at(0, 1000))

    expect([bPlus, bMinus]).toEqual([at(110, 278), at(-110, 278)])
  })
})
