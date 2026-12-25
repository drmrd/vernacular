import { describe, expect, it } from 'vitest'
import { GROUND_FLOOR_ID } from '../commands/handlers/roof-commands-test-support'
import { projectWithPorches } from '../commands/handlers/porch-commands-test-support'
import { porchArmDirection, porchArmPlacement } from '../index'
import { createWall } from '../model/factories'
import type { Porch } from '../model/porch'
import type { Point, Project, Wall } from '../model/types'
import { createPorch } from './create-porch'
import { SAMPLE_SUPPORTS, turnedAboutOrigin } from './porch-inside-corner-samples-test-support'
import { turnedAboutTheOrigin } from './porch-placement-across-a-corner-test-support'
import { clockwiseForm, storedFrom } from './porch-samples-test-support'

const TURN_DEGREES = 15
const HALF_TURN_DEGREES = 180
const PORCH_ID = 'porch-front'
const WALL_THICKNESS_MM = 200

function rectangle([west, south]: [number, number], [east, north]: [number, number]): Point[] {
  return [
    { x: west, y: south },
    { x: east, y: south },
    { x: east, y: north },
    { x: west, y: north },
  ]
}

/** A porch 6000 by 2400 against the south face of the house, then turned with the house. */
function turnedPorch(): Porch {
  const porch = createPorch({
    id: PORCH_ID,
    edges: [
      { id: 'south', start: { x: 1000, y: -2500 } },
      { id: 'east', start: { x: 7000, y: -2500 } },
      { id: 'north', start: { x: 7000, y: -100 }, kind: 'attached' },
      { id: 'west', start: { x: 1000, y: -100 } },
    ],
    deckDrop: 450,
    plateHeight: 2400,
    supports: SAMPLE_SUPPORTS,
    roof: { pitch: 0.25, overhang: 300 },
  })
  return turnedAboutOrigin(porch, TURN_DEGREES)
}

/** Walls on the center lines of an 8000 by 6000 room, turned as the porch is. */
function turnedHouse(): Wall[] {
  const corners = turnedAboutTheOrigin(rectangle([0, 0], [8000, 6000]), TURN_DEGREES)
  return corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, {
      id: `wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
}

function turnedProject(): Project {
  const project = projectWithPorches({ ground: [turnedPorch()] })
  project.floors[0]!.walls = turnedHouse()
  return project
}

function addArm(arm: readonly Point[]) {
  return porchArmPlacement(turnedProject(), { floorId: GROUND_FLOOR_ID, porchId: PORCH_ID }, arm)
}

describe('porchArmPlacement of a rectangle that misses a porch at an angle', () => {
  it('gives a rectangle on the plan axes, far from the porch, the refusal does-not-touch', () => {
    expect(addArm(rectangle([2000, -9000], [4000, -7000]))).toEqual({ refusal: 'does-not-touch' })
  })

  it('gives a rectangle on the plan axes that overlaps the porch the refusal no-porch-fits', () => {
    expect(addArm(rectangle([3000, -4000], [5000, -1000]))).toEqual({ refusal: 'no-porch-fits' })
  })

  it("gives an arm narrower than a pier, in the porch's direction, no-porch-fits", () => {
    const narrow = turnedAboutTheOrigin(rectangle([6800, -5000], [7000, -1500]), TURN_DEGREES)

    expect(addArm(narrow)).toEqual({ refusal: 'no-porch-fits' })
  })
})

const TURNED_FORMS: readonly [string, (porch: Porch) => Porch][] = [
  ['counterclockwise from a long side', (porch) => porch],
  ['counterclockwise from a short side', (porch) => storedFrom(porch, 1)],
  ['clockwise', clockwiseForm],
  ['clockwise from a short side', (porch) => storedFrom(clockwiseForm(porch), 1)],
]

describe('porchArmDirection of a porch at an angle', () => {
  it.each(TURNED_FORMS)(
    'is a unit vector along the longest side of an outline stored %s',
    (_form, stored) => {
      const radians = (TURN_DEGREES * Math.PI) / HALF_TURN_DEGREES

      const direction = porchArmDirection(stored(turnedPorch()))

      expect(Math.hypot(direction.x, direction.y)).toBeCloseTo(1)
      // Either way along the side will do, so only the cross product has to vanish.
      expect(direction.x * Math.sin(radians) - direction.y * Math.cos(radians)).toBeCloseTo(0)
    },
  )
})
