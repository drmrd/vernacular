import { describe, expect, it } from 'vitest'

import { armWalls } from '../../core/topology/mixed-junction-test-support'
import { at } from '../../core/topology/partition-end-test-support'
import { type Cut, DOOR, meshesFor, openingOn, WALL_MM } from './junction-opening-test-support'
import { isSolidAt } from './solid-probe-test-support'

const THICK = 450
const PARTITION = 114
const LOW_WALL_MM = 1000

/** A place in the bodies of the first two walls, in the door and in the window. */
const UNDER_BOTH = at(242.7, 98.3)
const SHARP = armWalls([
  [THICK, 0],
  [THICK, 45],
  [THICK, 90],
])
const WINDOW: Cut = { ...DOOR, type: 'casement-window', sill: 900, height: 1200 }

describe.each([160, 240])(
  'the 3D walls of a junction beside a door and a window that both start %s mm along',
  (from) => {
    const openings = [
      openingOn(SHARP[0]!, { ...WINDOW, from }),
      openingOn(SHARP[1]!, { ...DOOR, from }),
    ]

    it('stand below the sill of the window and above the head of the door', () => {
      const meshes = meshesFor(SHARP, openings)

      const solid = [500, 880, 920, 1500, 2000, 2060, 2420].map((height) =>
        isSolidAt(meshes, UNDER_BOTH, height),
      )

      expect(solid).toEqual([true, true, false, false, false, true, true])
    })
  },
)

const LOW_WINDOW: Cut = { ...DOOR, type: 'casement-window', sill: 300, height: 500 }

describe.each([160, 240])(
  'the 3D walls of a junction beside a door and a window in a low wall that both start %s mm along',
  (from) => {
    const openings = [
      openingOn(SHARP[0]!, { ...LOW_WINDOW, from }),
      openingOn(SHARP[1]!, { ...DOOR, from }),
    ]

    it('are open in the window, stand up to the top of its wall, and are open above it', () => {
      const meshes = meshesFor(SHARP, openings, [LOW_WALL_MM, WALL_MM, WALL_MM])

      const solid = [280, 320, 780, 820, 980, 1020, 2000, 2060].map((height) =>
        isSolidAt(meshes, UNDER_BOTH, height),
      )

      expect(solid).toEqual([true, false, false, true, true, false, false, true])
    })
  },
)

const ROUND_WINDOW: Cut = {
  ...DOOR,
  type: 'round-top-window',
  from: 240,
  sill: 800,
  height: 1400,
}

describe('the 3D walls of a junction beside a door and a round-headed window', () => {
  const openings = [
    openingOn(SHARP[0]!, ROUND_WINDOW),
    openingOn(SHARP[1]!, { ...DOOR, from: ROUND_WINDOW.from }),
  ]

  it('keep the wall over the shoulder of the window whole beside the door', () => {
    const meshes = meshesFor(SHARP, openings)

    const solid = [700, 1700, 1900, 2000, 2060, 2420].map((height) =>
      isSolidAt(meshes, UNDER_BOTH, height),
    )

    expect(solid).toEqual([true, false, true, true, true, true])
  })
})

const PARTITIONS = armWalls([
  [PARTITION, 0],
  [PARTITION, 30],
  [PARTITION, 60],
])
/** A place in the door and in the body of the wall at 30 degrees, outside the one at 60. */
const HELD_BY_SECOND = at(84.137, -3.281)

describe.each([
  { low: 'both other walls', heights: [WALL_MM, LOW_WALL_MM, LOW_WALL_MM], stands: false },
  { low: 'the wall that holds the place', heights: [WALL_MM, LOW_WALL_MM], stands: false },
  { low: 'the other wall only', heights: [WALL_MM, WALL_MM, LOW_WALL_MM], stands: true },
])('the 3D walls of a junction beside a door, with $low low', ({ heights, stands }) => {
  const door = openingOn(PARTITIONS[0]!, { ...DOOR, from: 0 })

  it(`${stands ? 'stand' : 'are open'} in the doorway above the height of a low wall`, () => {
    const meshes = meshesFor(PARTITIONS, [door], heights)

    const solid = [500, 1500, 1900, 2060].map((height) => isSolidAt(meshes, HELD_BY_SECOND, height))

    expect(solid).toEqual([true, stands, stands, true])
  })
})
