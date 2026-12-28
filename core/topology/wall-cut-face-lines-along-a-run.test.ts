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
