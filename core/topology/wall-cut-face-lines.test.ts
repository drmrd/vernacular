import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

import { standingFaces } from '../geometry/wall-face'
import {
  mouthsOf,
  mouthsStrokedAcross,
  openPointsOffTheLines,
  splitStarArbitrary,
  splitStarWalls,
  starArbitrary,
  starWalls,
  type SplitStar,
  type StarArm,
} from './open-face-test-support'
import { at, wallOf } from './partition-end-test-support'
import { cutWalls } from './wall-cut'
import { arm, cutInputOf, cutLines, line, type Line } from './wall-cut-test-support'

const RUN_MM = 3000
const THICK_MM = 450
const MIDDLE_MM = 300
const THIN_MM = 114
/** The faces of a 450 mm wall on the x axis lie at this distance from it. */
const HALF_THICK = THICK_MM / 2
/** A 114 mm wall that leaves the origin at 45 degrees ends on that face between these. */
const MOUTH_NEAR_X = 144.4
const MOUTH_FAR_X = 305.6
const STAR_RUNS = 200
const STAR_SEED = 20261228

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

describe('the face lines of a wall that stands beside a buried stub', () => {
  it('stop at the two corners of a thinner wall that goes on from the far side of the stub', () => {
    const walls = [
      wallOf('thick', [at(0, 0), at(RUN_MM, 0)], THICK_MM),
      wallOf('thin', [at(0, 0), at(-RUN_MM, 0)], 75),
      wallOf('side', [at(90, 0), at(90, RUN_MM)], MIDDLE_MM),
    ]

    const cut = cutLines(walls)

    expect(cut['side']!.stroked.filter(([start]) => start.x === -60)).toEqual([
      line([-60, -HALF_THICK], [-60, -37.5]),
      line([-60, 37.5], [-60, RUN_MM]),
    ])
  })

  it('stop at the two corners of a thinner wall that ends on the wall going on from the stub', () => {
    const walls = [
      wallOf('through', [at(0, -RUN_MM), at(0, RUN_MM)], THICK_MM),
      wallOf('stub', [at(0, 0), at(60, 0)], 100),
      wallOf('side', [at(60, 0), at(RUN_MM, 0)], MIDDLE_MM),
      arm('thin', 50, 25),
    ]

    const cut = cutLines(walls)

    expect(cut['side']!.stroked).toEqual([
      line([HALF_THICK, 150], [262.5, 150]),
      line([380.8, 150], [RUN_MM, 150]),
      line([HALF_THICK, -150], [RUN_MM, -150]),
    ])
  })

  it('hold no line across a mouth in any star with one arm split into a stub and a wall', () => {
    const onTheWallBehindTheStub: SplitStar = {
      arms: [
        { thickness: THICK_MM, degrees: 90 },
        { thickness: THICK_MM, degrees: 270 },
        { thickness: 150, degrees: 0 },
        { thickness: 75, degrees: 25 },
      ],
      splitArm: 2,
      stubMm: 60,
      onwardThickness: MIDDLE_MM,
    }
    expect(mouthsOf(splitStarWalls(onTheWallBehindTheStub))).not.toEqual([])

    fc.assert(
      fc.property(splitStarArbitrary(), (star) => {
        const walls = splitStarWalls(star)
        const { faceLines } = cutWalls(cutInputOf(walls))

        expect(mouthsStrokedAcross(walls, faceLines)).toEqual([])
      }),
      { examples: [[onTheWallBehindTheStub]], numRuns: STAR_RUNS, seed: STAR_SEED },
    )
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

  it('stay whole on a face that a junction fill, cut by a door, stands on from inside the wall', () => {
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
      line([0, -half], [RUN_MM, -half]),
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

/**
 * Walls of 1500 mm from one point. A junction fill lies inside the 450 mm wall, flush with its face
 * at y = 225, where open ground runs beside the first 240 mm.
 */
const FLUSH_FILL: StarArm[] = [
  { thickness: 450, degrees: 180 },
  { thickness: 150, degrees: 150 },
  { thickness: 75, degrees: 0 },
  { thickness: 75, degrees: 330 },
]

describe('the face lines of walls that leave one point', () => {
  it('run whole along a face that a junction fill lies flush with from inside the wall', () => {
    const cut = cutLines(starWalls(FLUSH_FILL))

    expect(cut['arm-0']!.stroked.filter(([start]) => start.y === HALF_THICK)).toEqual([
      line([0, HALF_THICK], [-1500, HALF_THICK]),
    ])
  })

  it('run whole along a far face that a thinner wall reaches through the thicker one', () => {
    const walls = [
      wallOf('stub', [at(0, 0), at(0, 167)], MIDDLE_MM),
      wallOf('onward', [at(0, 167), at(0, RUN_MM)], 75),
      arm('thick', MIDDLE_MM, 210),
      arm('through', 75, 60),
    ]

    const { faceLines } = cutWalls(cutInputOf(walls))

    expect(cutLines(walls)['thick']!.stroked).toContainEqual(line([150, -86.6], [-2523.1, -1629.9]))
    expect(mouthsStrokedAcross(walls, faceLines)).toEqual([])
  })

  it('cover each point of a face with open ground beside it', () => {
    fc.assert(
      fc.property(starArbitrary(), (arms) => {
        const walls = starWalls(arms)
        const lines = cutWalls(cutInputOf(walls)).faceLines.flat()

        expect(openPointsOffTheLines(walls, lines)).toEqual([])
      }),
      { examples: [[FLUSH_FILL]], numRuns: STAR_RUNS, seed: STAR_SEED },
    )
  })

  it('hold no line across the mouth of a thinner wall that ends on them', () => {
    const sharpCorner: StarArm[] = [
      { thickness: THICK_MM, degrees: 0 },
      { thickness: THIN_MM, degrees: 45 },
    ]
    expect(mouthsOf(starWalls(sharpCorner))).not.toEqual([])

    fc.assert(
      fc.property(starArbitrary(), (arms) => {
        const walls = starWalls(arms)
        const { faceLines } = cutWalls(cutInputOf(walls))

        expect(mouthsStrokedAcross(walls, faceLines)).toEqual([])
      }),
      { examples: [[sharpCorner]], numRuns: STAR_RUNS, seed: STAR_SEED },
    )
  })
})
