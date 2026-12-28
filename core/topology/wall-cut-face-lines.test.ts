import { describe, expect, it } from 'vitest'

import { standingFaces } from '../geometry/wall-face'
import type { Point, Wall } from '../model/types'
import { at, wallOf } from './partition-end-test-support'
import type { ClearSpan } from './wall-cover-test-support'
import { cutWalls } from './wall-cut'
import { cutInputOf } from './wall-cut-test-support'

const RUN_MM = 3000
const THICK_MM = 450
const MIDDLE_MM = 300
const THIN_MM = 114
/** The faces of a 450 mm wall on the x axis lie at this distance from it. */
const HALF_THICK = THICK_MM / 2
/** A 114 mm wall that leaves the origin at 45 degrees ends on that face between these. */
const MOUTH_NEAR_X = 144.4
const MOUTH_FAR_X = 305.6
const TENTHS_PER_MM = 10

type Line = readonly [Point, Point]

function arm(id: string, thickness: number, degrees: number): Wall {
  const angle = (degrees * Math.PI) / 180
  const far = at(RUN_MM * Math.cos(angle), RUN_MM * Math.sin(angle))
  return wallOf(id, [at(0, 0), far], thickness)
}

// Adding zero turns a negative zero into zero, which `toEqual` tells apart.
const tenth = (value: number): number => Math.round(value * TENTHS_PER_MM) / TENTHS_PER_MM + 0

const rounded = (lines: readonly Line[]): Line[] =>
  lines.map(
    ([start, end]): Line => [at(tenth(start.x), tenth(start.y)), at(tenth(end.x), tenth(end.y))],
  )

const line = (start: [number, number], end: [number, number]): Line => [at(...start), at(...end)]

/** For each wall, the lines that the cut gives to stroke and the standing faces of its stretches. */
function cutLines(walls: readonly Wall[], clear: readonly ClearSpan[] = []) {
  const input = cutInputOf(walls, clear)
  const { faceLines, stretches } = cutWalls(input)
  const piecesOf = (wallId: string): number[] =>
    input.graph.edges.flatMap((edge, index) => (edge.wallId === wallId ? [index] : []))
  return Object.fromEntries(
    walls.map(({ id }) => [
      id,
      {
        stroked: rounded(piecesOf(id).flatMap((index) => faceLines[index]!)),
        standing: rounded(
          piecesOf(id).flatMap((index) => stretches[index]!.flatMap(standingFaces)),
        ),
      },
    ]),
  )
}

/** A 450 mm wall along the x axis and a 114 mm wall that leaves its start at 45 degrees. */
const thick = arm('thick', THICK_MM, 0)
const thin = arm('thin', THIN_MM, 45)

const WHOLE_MINUS_FACE = line([0, -HALF_THICK], [RUN_MM, -HALF_THICK])

const BESIDE_THE_MOUTH: Line[] = [
  line([0, HALF_THICK], [MOUTH_NEAR_X, HALF_THICK]),
  line([MOUTH_FAR_X, HALF_THICK], [RUN_MM, HALF_THICK]),
  WHOLE_MINUS_FACE,
]

describe('the face lines of a wall that a thinner wall ends on', () => {
  it('stop at the two corners of that end, and the far face stays one line', () => {
    const cut = cutLines([thick, thin])

    expect(cut['thick']!.stroked).toEqual(BESIDE_THE_MOUTH)
    expect(cut['thin']!.stroked).toEqual(cut['thin']!.standing)
  })

  it('stop at them also where the end is at the far end of the wall', () => {
    const towardTheCorner = wallOf('thick', [at(RUN_MM, 0), at(0, 0)], THICK_MM)

    const cut = cutLines([towardTheCorner, thin])

    expect(cut['thick']!.stroked).toEqual([
      line([RUN_MM, -HALF_THICK], [0, -HALF_THICK]),
      line([RUN_MM, HALF_THICK], [MOUTH_FAR_X, HALF_THICK]),
      line([MOUTH_NEAR_X, HALF_THICK], [0, HALF_THICK]),
    ])
  })

  it('open a face of a corner where a partition goes on in line with the other wall', () => {
    const half = MIDDLE_MM / 2
    const end = THIN_MM / 2
    const walls = [
      arm('east', MIDDLE_MM, 0),
      arm('north', MIDDLE_MM, 90),
      arm('west', THIN_MM, 180),
    ]

    const cut = cutLines(walls)

    expect(cut['north']!.stroked).toEqual([
      line([-half, -half], [-half, -end]),
      line([-half, end], [-half, RUN_MM]),
      line([half, half], [half, RUN_MM]),
    ])
    expect(cut['east']!.stroked).toEqual(cut['east']!.standing)
    expect(cut['west']!.stroked).toEqual(cut['west']!.standing)
  })

  it('open along the fill where two partitions overlap on the face, one corner of each', () => {
    const cut = cutLines([thick, arm('first', THIN_MM, 40), arm('second', THIN_MM, 60)])

    expect(cut['thick']!.stroked).toEqual([
      line([0, HALF_THICK], [64.1, HALF_THICK]),
      line([356.8, HALF_THICK], [RUN_MM, HALF_THICK]),
      WHOLE_MINUS_FACE,
    ])
    expect(cut['first']!.stroked).toEqual(cut['first']!.standing)
    expect(cut['second']!.stroked).toEqual(cut['second']!.standing)
  })
})

describe('the face lines of a wall with an opening beside the end of a thinner wall', () => {
  it('are one whole line on each face where a door takes that end away', () => {
    const cut = cutLines([thick, thin], [{ wall: thin, from: 0, to: 900 }])

    expect(cut['thick']!.stroked).toEqual([
      line([0, HALF_THICK], [RUN_MM, HALF_THICK]),
      WHOLE_MINUS_FACE,
    ])
    expect(cut['thin']!.stroked).toEqual(cut['thin']!.standing)
  })

  it('keep the mouth open where a door of the thinner wall starts past that end', () => {
    const cut = cutLines([thick, thin], [{ wall: thin, from: 600, to: 1500 }])

    expect(cut['thick']!.stroked).toEqual(BESIDE_THE_MOUTH)
    expect(cut['thin']!.stroked).toEqual(cut['thin']!.standing)
  })

  it('stop at what is left of the mouth where a door starts between the corners of the end', () => {
    const cut = cutLines([thick, thin], [{ wall: thin, from: 300, to: 1500 }])

    expect(cut['thick']!.stroked).toEqual([
      line([0, HALF_THICK], [MOUTH_NEAR_X, HALF_THICK]),
      line([199.3, HALF_THICK], [RUN_MM, HALF_THICK]),
      WHOLE_MINUS_FACE,
    ])
  })

  it('open beside a side of a junction fill that stands on a face because a door cut the fill', () => {
    const half = MIDDLE_MM / 2
    const slanted = arm('slanted', MIDDLE_MM, -20)
    const walls = [
      slanted,
      arm('east', MIDDLE_MM, 0),
      arm('back', 150, 140),
      arm('north', 150, 65),
      arm('south', THIN_MM, -50),
    ]

    const cut = cutLines(walls, [{ wall: slanted, from: 37.6, to: 1400 }])

    expect(cut['east']!.stroked.filter(([start]) => start.y === -half)).toEqual([
      line([0, -half], [200.3, -half]),
      line([227.9, -half], [RUN_MM, -half]),
    ])
  })

  it('stop at the mouth and at both jambs of a window past it', () => {
    const cut = cutLines([thick, thin], [{ wall: thick, from: 600, to: 1500 }])

    expect(cut['thick']!.stroked).toEqual([
      line([0, HALF_THICK], [MOUTH_NEAR_X, HALF_THICK]),
      line([MOUTH_FAR_X, HALF_THICK], [600, HALF_THICK]),
      line([0, -HALF_THICK], [600, -HALF_THICK]),
      line([1500, HALF_THICK], [RUN_MM, HALF_THICK]),
      line([1500, -HALF_THICK], [RUN_MM, -HALF_THICK]),
    ])
  })

  it('still stop at the near corner of the mouth where a window takes the far one', () => {
    const cut = cutLines([thick, thin], [{ wall: thick, from: 200, to: 1100 }])

    expect(cut['thick']!.stroked).toEqual([
      line([0, HALF_THICK], [MOUTH_NEAR_X, HALF_THICK]),
      line([0, -HALF_THICK], [200, -HALF_THICK]),
      line([1100, HALF_THICK], [RUN_MM, HALF_THICK]),
      line([1100, -HALF_THICK], [RUN_MM, -HALF_THICK]),
    ])
  })
})

/** Two 300 mm walls, the second turned `degrees` from the x axis, and a partition across them. */
function partitionAcrossTheCorner(degrees: number, partitionDegrees: number) {
  const partition = arm('partition', THIN_MM, partitionDegrees)
  const walls = [arm('east', MIDDLE_MM, 0), arm('other', MIDDLE_MM, degrees), partition]
  return { partition, walls }
}

describe('the face lines of walls with a partition across their outer corner', () => {
  it.each([
    {
      degrees: 90,
      partitionDegrees: 225,
      east: [line([150, 150], [RUN_MM, 150]), line([-69.4, -150], [RUN_MM, -150])],
      other: [line([-150, -69.4], [-150, RUN_MM]), line([150, 150], [150, RUN_MM])],
    },
    {
      degrees: 140,
      partitionDegrees: 250,
      east: [line([54.6, 150], [RUN_MM, 150]), line([6.1, -150], [RUN_MM, -150])],
      other: [line([-101.1, -111], [-2394.6, 1813.5]), line([54.6, 150], [-2201.7, 2043.3])],
    },
  ])(
    'start where they leave the partition, for walls $degrees degrees apart',
    ({ degrees, partitionDegrees, east, other }) => {
      const cut = cutLines(partitionAcrossTheCorner(degrees, partitionDegrees).walls)

      expect(cut['east']!.stroked).toEqual(east)
      expect(cut['other']!.stroked).toEqual(other)
      expect(cut['partition']!.stroked).toEqual(cut['partition']!.standing)
    },
  )

  it('run whole to the tip of the corner where a door of the partition takes its end away', () => {
    const { partition, walls } = partitionAcrossTheCorner(90, 225)

    const cut = cutLines(walls, [{ wall: partition, from: 0, to: 900 }])

    expect(cut['east']!.stroked).toContainEqual(line([-150, -150], [RUN_MM, -150]))
    expect(cut['other']!.stroked).toContainEqual(line([-150, -150], [-150, RUN_MM]))
  })
})

describe('the face lines of a thick wall that a second wall splits inside a mouth', () => {
  it('stop at both corners of the mouth, on the piece on each side of the split', () => {
    const beyond = wallOf('beyond', [at(200, 0), at(200, -RUN_MM)], THIN_MM)

    const cut = cutLines([thick, thin, beyond])

    expect(cut['thick']!.stroked).toEqual([
      line([0, HALF_THICK], [MOUTH_NEAR_X, HALF_THICK]),
      line([0, -HALF_THICK], [143, -HALF_THICK]),
      line([MOUTH_FAR_X, HALF_THICK], [RUN_MM, HALF_THICK]),
      line([257, -HALF_THICK], [RUN_MM, -HALF_THICK]),
    ])
  })
})

describe('the face lines of walls that are all of one thickness', () => {
  const through = wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], MIDDLE_MM)
  const stem = wallOf('stem', [at(0, -RUN_MM), at(0, 0)], MIDDLE_MM)

  it.each([
    ['a corner', [arm('east', MIDDLE_MM, 0), arm('north', MIDDLE_MM, 90)]],
    ['a T', [through, stem]],
  ])('are the standing faces of the stretches at %s', (_junction, walls) => {
    const input = cutInputOf(walls)

    const { faceLines, stretches } = cutWalls(input)

    expect(faceLines).toHaveLength(input.graph.edges.length)
    expect(faceLines).toEqual(stretches.map((each) => each.flatMap(standingFaces)))
  })
})
