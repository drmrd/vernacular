import { describe, expect, it } from 'vitest'

import type { Wall } from '../model/types'
import { at, wallOf } from './partition-end-test-support'
import { arm, cutLines, line } from './wall-cut-test-support'

const RUN_MM = 3000
const THICK_MM = 450
const MIDDLE_MM = 300
const THIN_MM = 114
/** The faces of a 450 mm wall on the x axis lie at this distance from it. */
const HALF_THICK = THICK_MM / 2

/** A 114 mm wall that ends on the x axis at `x` and comes from the south. */
const fromTheSouth = (id: string, x: number, thickness = THIN_MM): Wall =>
  wallOf(id, [at(x, 0), at(x, -RUN_MM)], thickness)

const northFace = (cut: ReturnType<typeof cutLines>, id: string) =>
  cut[id]!.stroked.filter(([start]) => start.y === HALF_THICK)

describe('the face lines of a split thick wall beside a junction fill', () => {
  /** The fill between the walls at 25 and 70 degrees stands on the face from x = 21.2 to 837.4. */
  const junction = [
    arm('thick', THICK_MM, 0),
    arm('middle', MIDDLE_MM, 25),
    arm('thin', THIN_MM, 70),
  ]

  it.each([
    {
      split: 500,
      where: 'on the piece past the split',
      face: [line([837.4, HALF_THICK], [RUN_MM, HALF_THICK])],
    },
    {
      split: 1000,
      where: 'on the piece that holds the whole fill',
      face: [
        line([0, HALF_THICK], [21.2, HALF_THICK]),
        line([837.4, HALF_THICK], [1000, HALF_THICK]),
        line([1000, HALF_THICK], [RUN_MM, HALF_THICK]),
      ],
    },
  ])('stop at the fill $where', ({ split, face }) => {
    const cut = cutLines([...junction, fromTheSouth('beyond', split)])

    expect(northFace(cut, 'thick')).toEqual(face)
  })
})

describe('the face lines of a thick wall behind a buried stub beside a junction fill', () => {
  it('stop at the fill, on both faces as far as it stands', () => {
    const walls = [
      wallOf('stub', [at(0, 0), at(60, 0)], 100),
      wallOf('onward', [at(60, 0), at(RUN_MM, 0)], THICK_MM),
      arm('middle', MIDDLE_MM, 25),
      arm('thin', THIN_MM, 70),
    ]

    const cut = cutLines(walls)

    expect(cut['onward']!.stroked).toEqual([
      line([0, HALF_THICK], [21.2, HALF_THICK]),
      line([837.4, HALF_THICK], [RUN_MM, HALF_THICK]),
      line([0, -HALF_THICK], [RUN_MM, -HALF_THICK]),
    ])
  })
})

describe('the face lines of a thick wall that two walls split on the far side of a mouth', () => {
  it.each([
    {
      where: 'both before the mouth',
      degrees: 20,
      beyond: { thickness: THIN_MM, splits: [200, 400] },
      face: [
        line([0, HALF_THICK], [200, HALF_THICK]),
        line([200, HALF_THICK], [400, HALF_THICK]),
        line([400, HALF_THICK], [451.5, HALF_THICK]),
        line([784.8, HALF_THICK], [RUN_MM, HALF_THICK]),
      ],
    },
    {
      where: 'one before the mouth and one inside it',
      degrees: 45,
      beyond: { thickness: 50, splits: [60, 200] },
      face: [
        line([0, HALF_THICK], [60, HALF_THICK]),
        line([60, HALF_THICK], [144.4, HALF_THICK]),
        line([305.6, HALF_THICK], [RUN_MM, HALF_THICK]),
      ],
    },
  ])('stop at both corners of the mouth, with the splits $where', ({ degrees, beyond, face }) => {
    const walls = [
      arm('thick', THICK_MM, 0),
      arm('thin', THIN_MM, degrees),
      ...beyond.splits.map((x, index) => fromTheSouth(`beyond-${index}`, x, beyond.thickness)),
    ]

    const cut = cutLines(walls)

    expect(northFace(cut, 'thick')).toEqual(face)
  })
})

describe('the face lines of a thick run of two walls that meet inside a mouth', () => {
  it('stop at both corners of the mouth', () => {
    const walls = [
      wallOf('west', [at(0, 0), at(200, 0)], THICK_MM),
      wallOf('east', [at(200, 0), at(RUN_MM, 0)], THICK_MM),
      arm('thin', THIN_MM, 45),
    ]

    const cut = cutLines(walls)

    expect(northFace(cut, 'west')).toEqual([line([0, HALF_THICK], [144.4, HALF_THICK])])
    expect(northFace(cut, 'east')).toEqual([line([305.6, HALF_THICK], [RUN_MM, HALF_THICK])])
  })
})

describe('the face lines of a thick run that a buried stub of another thickness breaks', () => {
  it('stop at both corners of the mouth, also on the wall behind the stub', () => {
    const walls = [
      wallOf('near', [at(0, 0), at(200, 0)], THICK_MM),
      wallOf('stub', [at(200, 0), at(260, 0)], 100),
      wallOf('onward', [at(260, 0), at(RUN_MM, 0)], THICK_MM),
      fromTheSouth('crossing', 200, MIDDLE_MM),
      arm('thin', THIN_MM, 45),
    ]

    const cut = cutLines(walls)

    expect(northFace(cut, 'near')).toEqual([line([0, HALF_THICK], [144.4, HALF_THICK])])
    expect(cut['onward']!.stroked).toEqual([
      line([305.6, HALF_THICK], [RUN_MM, HALF_THICK]),
      line([350, -HALF_THICK], [RUN_MM, -HALF_THICK]),
    ])
  })
})

/** Each wall of `walls` strokes all of its standing faces and nothing else. */
function expectEveryFaceStroked(walls: readonly Wall[]): void {
  const cut = cutLines(walls)
  for (const { id } of walls) expect(cut[id]!.stroked).toEqual(cut[id]!.standing)
}

describe('the face lines of a thick wall that goes on as a thinner one in line', () => {
  it('end the run at the change, so a wall there opens no line of the thinner part', () => {
    expectEveryFaceStroked([
      arm('thick', THICK_MM, 180),
      arm('onward', 150, 0),
      arm('other', 150, 15),
    ])
  })
})

describe('the face lines of a wall beside walls that are no thinner', () => {
  it.each([
    {
      beside: 'walls of its own thickness',
      walls: [arm('east', THICK_MM, 0), arm('middle', THICK_MM, 25), arm('north', THICK_MM, 50)],
    },
    {
      beside: 'a thicker wall',
      walls: [arm('thick', THICK_MM, 0), arm('first', 150, 150), arm('second', 150, 210)],
    },
  ])('are all of its standing faces, beside $beside', ({ walls }) => {
    expectEveryFaceStroked(walls)
  })
})

describe('the face lines of a wall with a short piece between two junctions', () => {
  it('stop at both mouths and go on past the short piece', () => {
    const walls = [
      wallOf('through', [at(-RUN_MM, 0), at(RUN_MM, 0)], MIDDLE_MM),
      wallOf('north', [at(0, 0), at(0, RUN_MM)], THIN_MM),
      fromTheSouth('south', 20),
    ]

    const cut = cutLines(walls)

    expect(cut['through']!.stroked).toEqual([
      line([-RUN_MM, 150], [-57, 150]),
      line([-RUN_MM, -150], [-37, -150]),
      line([57, 150], [RUN_MM, 150]),
      line([77, -150], [RUN_MM, -150]),
    ])
  })
})
