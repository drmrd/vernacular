import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point } from '../../core'
import { at, wallOf } from '../../core/topology/partition-end-test-support'
import {
  DOOR,
  DOOR_HEIGHT,
  fillsOf,
  meshesFor,
  openingOn,
  WALL_MM,
} from './junction-opening-test-support'
import { isSolidAt, volumeOf } from './solid-probe-test-support'

const THICK = 300
const PARTITION = 114
const DOOR_MM = 900
/** How far the door reaches into each fill, which is as wide as a partition. */
const INSIDE_FILL_MM = 27
const BELOW_HEAD = 1000
const ABOVE_HEAD = 2100
/** The volume of a mesh and its expected value may differ by this share. */
const VOLUME_SHARE = 0.001

/**
 * Partitions from opposite sides leave a 20 mm piece of the 300 mm wall between them. The piece is
 * shorter than what the partitions take from it and draws nothing, yet the wall runs on there.
 */
const THROUGH = wallOf('through', [at(-3000, 0), at(3000, 0)], THICK)
const WALLS = [
  THROUGH,
  wallOf('north', [at(0, 3000), at(0, -50)], PARTITION),
  wallOf('south', [at(20, -3000), at(20, 50)], PARTITION),
]

interface Doorway {
  readonly name: string
  /** Where the door starts, from the start of the through wall. */
  readonly from: number
  /** Two places in the doorway that lie in the fill, one on each side of the center line. */
  readonly places: readonly [Point, Point]
}

const DOORWAYS: Doorway[] = [
  { name: 'west of the first partition', from: 2070, places: [at(-44, 80), at(-44, -80)] },
  { name: 'east of the second partition', from: 3050, places: [at(64, 80), at(64, -80)] },
]

const build = ({ from }: Doorway): THREE.Mesh[] =>
  meshesFor(WALLS, [openingOn(THROUGH, { ...DOOR, from, width: DOOR_MM })])

describe.each(DOORWAYS)(
  'the 3D fills beside a wall piece that draws nothing, with a door $name',
  (doorway) => {
    it('keep the doorway clear over the full depth of the wall, and stand above its head', () => {
      const meshes = build(doorway)

      const solid = doorway.places.map((place) =>
        [BELOW_HEAD, ABOVE_HEAD].map((height) => isSolidAt(meshes, place, height)),
      )

      expect(solid).toEqual([
        [false, true],
        [false, true],
      ])
    })

    it('keep all of their volume but the doorway', () => {
      const volume = fillsOf(build(doorway)).reduce((sum, fill) => sum + volumeOf(fill), 0)
      const expected = 2 * PARTITION * THICK * WALL_MM - INSIDE_FILL_MM * THICK * DOOR_HEIGHT

      expect(Math.abs(volume - expected)).toBeLessThan(expected * VOLUME_SHARE)
    })
  },
)
