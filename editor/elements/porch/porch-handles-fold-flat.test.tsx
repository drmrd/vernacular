import { act, cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  flightPlace,
  flightPlaces,
  foldedBayPorch,
  FOUR_FLIGHTS,
} from '../../../core/porch/porch-folded-bay-test-support'
import {
  exampleBuildingWalls,
  SAMPLE_SUPPORTS,
  threeSidedPorch,
} from '../../../core/porch/porch-inside-corner-samples-test-support'
import { turned } from '../../../core/porch/porch-outline-carried-over-test-support'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { handleButton, holdOnHandle, sizeSentenceOf } from './porch-handle-keys-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

// The entry bay of the folded bay porch runs from its front at y = -4400 back to the porch front at
// y = -2400. At the zoom these tests mount with, a handle is caught from 150 mm away.
const BAY_FRONT_HANDLE: Point = { x: 4500, y: -4400 }
const EAST_FRONT_HANDLE: Point = { x: 8000, y: -2400 }
const SHORT_OF_THE_FRONT: Point = { x: 4500, y: -2408 }
const PAST_THE_FRONT: Point = { x: 4500, y: -2392 }
const SHORT_OF_THE_BAY_FRONT: Point = { x: 8000, y: -4392 }
const HUNDRED_SHORT_OF_THE_FRONT: Point = { x: 4500, y: -2500 }
// The west arm of the three sided porch ends 1000 mm short of the north face of the house at
// y = 6000, and its east arm 100 mm short of it, so both lines are in reach of one release point.
const WEST_ARM_END_MM = 5000
const EAST_ARM_END_MM = 5900
const WEST_ARM_END_HANDLE: Point = { x: -1000, y: WEST_ARM_END_MM }
const NEARER_THE_WALL_FACE: Point = { x: -50, y: 5990 }
const NEARER_THE_OTHER_ARM: Point = { x: -50, y: 5910 }
/** Pixels per millimeter at which a handle is caught from 30 mm away. */
const CLOSE_ZOOM = 0.4

/** The proxy names of the bay front and of the porch front east of it, without the porch's name. */
const BAY_FRONT = 'South edge 2'
const EAST_FRONT = 'South edge 3'
const SHALLOW_BAY_FRONT_MM = -2800
const PRESSES_THAT_FOLD_THE_SHALLOW_BAY = 2
const FLIGHTS_ON_THE_FRONTS = FOUR_FLIGHTS.filter(({ edgeId }) => edgeId !== 'bay-west')

const FLIGHTS_ON_THE_FRONT_LINE = [
  flightPlace('bay-front-steps', { x: 4500, y: -2400 }),
  flightPlace('east-front-steps', { x: 8000, y: -2400 }),
  flightPlace('west-front-steps', { x: 1500, y: -2400 }),
]

const FLIGHTS_WITH_THE_EAST_FRONT_AT_THE_SHALLOW_BAY_FRONT = [
  flightPlace('bay-front-steps', { x: 4500, y: SHALLOW_BAY_FRONT_MM }),
  flightPlace('east-front-steps', { x: 8000, y: SHALLOW_BAY_FRONT_MM }),
  flightPlace('west-front-steps', { x: 1500, y: -2400 }),
]

function mountBayPorch() {
  return mountSelectedPorch(foldedBayPorch(), { walls: exampleBuildingWalls() })
}

function drag(mounted: ReturnType<typeof mountSelectedPorch>, from: Point, to: Point): void {
  mounted.pressDown(from)
  mounted.dragTo(to)
  mounted.release(to)
}

describe('a drag of a porch edge handle that comes near the line of a parallel side', () => {
  it.each([
    { where: 'just short of', to: SHORT_OF_THE_FRONT },
    { where: 'just past', to: PAST_THE_FRONT },
  ])('folds the entry bay flat when the bay front is released $where the porch front', ({ to }) => {
    const mounted = mountBayPorch()

    drag(mounted, BAY_FRONT_HANDLE, to)

    const stored = mounted.storedPorch()!
    expect(stored.outline).toHaveLength(4)
    expect(flightPlaces(stored)).toEqual(FLIGHTS_ON_THE_FRONT_LINE)
  })

  it('brings a part of the front level with the bay front, the nearest parallel side', () => {
    const mounted = mountBayPorch()

    drag(mounted, EAST_FRONT_HANDLE, SHORT_OF_THE_BAY_FRONT)

    const stored = mounted.storedPorch()!
    expect(stored.outline).toHaveLength(6)
    expect(flightPlaces(stored)).toEqual([
      flightPlace('bay-front-steps', { x: 4500, y: -4400 }),
      flightPlace('bay-west-steps', { x: 3000, y: -3400 }),
      flightPlace('east-front-steps', { x: 8000, y: -4400 }),
      flightPlace('west-front-steps', { x: 1500, y: -2400 }),
    ])
  })

  it('folds the bay of a porch that stands at an angle flat', () => {
    const porch = foldedBayPorch()
    const outline = porch.outline.map((edge) => ({ ...edge, start: turned([edge.start])[0]! }))
    const mounted = mountSelectedPorch({ ...porch, outline }, { walls: [] })
    const [from, to] = turned([BAY_FRONT_HANDLE, SHORT_OF_THE_FRONT])

    drag(mounted, from!, to!)

    const stored = mounted.storedPorch()!
    expect(stored.outline).toHaveLength(4)
    expect(flightPlaces(stored)).toEqual(
      FLIGHTS_ON_THE_FRONT_LINE.map(({ id, x, y }) => flightPlace(id, turned([{ x, y }])[0]!)),
    )
  })

  it('keeps the bay when the line is farther off than the catch distance of the zoom', () => {
    const mounted = mountBayPorch()
    mounted.zoomTo(CLOSE_ZOOM)

    drag(mounted, BAY_FRONT_HANDLE, HUNDRED_SHORT_OF_THE_FRONT)

    expect(mounted.storedPorch()).toEqual(mounted.porch)
  })

  it('keeps the bay when snapping is off', () => {
    const mounted = mountBayPorch()
    mounted.turnSnappingOff()

    drag(mounted, BAY_FRONT_HANDLE, SHORT_OF_THE_FRONT)

    expect(mounted.storedPorch()).toEqual(mounted.porch)
  })
})

/** The three sided porch with arms of two lengths, both short of the north face of the house. */
function unevenArmPorch() {
  const porch = threeSidedPorch({ supports: SAMPLE_SUPPORTS })
  const armEnds = new Map([
    ['west-end', WEST_ARM_END_MM],
    ['west', WEST_ARM_END_MM],
    ['east-end', EAST_ARM_END_MM],
    ['east-wall', EAST_ARM_END_MM],
  ])
  const outline = porch.outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x, y: armEnds.get(edge.id) ?? edge.start.y },
  }))
  return { ...porch, outline }
}

describe('a drag of a porch arm end with a wall face and the other arm end both in reach', () => {
  it.each([
    { target: 'the wall face', to: NEARER_THE_WALL_FACE, endsAt: 6000 },
    { target: 'the line of the other arm end', to: NEARER_THE_OTHER_ARM, endsAt: 5900 },
  ])('ends the arm on $target when that is the nearer of the two', ({ to, endsAt }) => {
    const mounted = mountSelectedPorch(unevenArmPorch(), { walls: exampleBuildingWalls() })

    drag(mounted, WEST_ARM_END_HANDLE, to)

    const outline = mounted.storedPorch()!.outline
    for (const id of ['west-end', 'west']) {
      expect(outline.find((edge) => edge.id === id)?.start.y).toBeCloseTo(endsAt)
    }
  })
})

/** The entry bay 400 deep: one press leaves it 300 deep, and the rules refuse the press after that. */
function mountShallowBayPorch() {
  const porch = foldedBayPorch(FLIGHTS_ON_THE_FRONTS, { bayFront: SHALLOW_BAY_FRONT_MM })
  return mountSelectedPorch(porch, { walls: exampleBuildingWalls() })
}

describe('an arrow key held on the bay front until the porch rules refuse the next step', () => {
  it('folds the bay flat onto the line of the porch front and says the new size', () => {
    const mounted = mountShallowBayPorch()

    holdOnHandle(BAY_FRONT, 'ArrowUp', PRESSES_THAT_FOLD_THE_SHALLOW_BAY)

    const stored = mounted.storedPorch()!
    expect(stored.outline).toHaveLength(4)
    expect(flightPlaces(stored)).toEqual(FLIGHTS_ON_THE_FRONT_LINE)
    expect(liveRegionText()).toBe(sizeSentenceOf(10000, 2400))
    act(() => void mounted.session.undo())
    expect(mounted.storedPorch()).toEqual(mounted.porch)
  })
})

/** The repeats of a held key go to whatever has the focus, as a browser sends them. */
function repeatOnTheFocused(key: string, repeats: number): void {
  for (let repeat = 0; repeat < repeats; repeat += 1) {
    fireEvent.keyDown(document.activeElement!, { key, repeat: true })
  }
}

describe('an arrow key held on after the press that folds a side of a porch away', () => {
  it.each([
    {
      handle: BAY_FRONT,
      key: 'ArrowUp',
      mergedEdge: 'South edge',
      depth: 2400,
      corners: 4,
      flights: FLIGHTS_ON_THE_FRONT_LINE,
    },
    {
      handle: EAST_FRONT,
      key: 'ArrowDown',
      mergedEdge: 'South edge 2',
      depth: 2800,
      corners: 6,
      flights: FLIGHTS_WITH_THE_EAST_FRONT_AT_THE_SHALLOW_BAY_FRONT,
    },
  ])(
    'leaves the porch where the fold put it, with the focus on $mergedEdge, from $handle',
    ({ handle, key, mergedEdge, ...folded }) => {
      const mounted = mountShallowBayPorch()
      holdOnHandle(handle, key, PRESSES_THAT_FOLD_THE_SHALLOW_BAY)

      repeatOnTheFocused(key, 2)

      expect(mounted.dispatched().map((command) => command.type)).not.toContain(
        'elements/translate',
      )
      const stored = mounted.storedPorch()!
      expect(stored.outline).toHaveLength(folded.corners)
      expect(flightPlaces(stored)).toEqual(folded.flights)
      expect(document.activeElement).toBe(handleButton(mergedEdge))
      expect(liveRegionText()).toContain(sizeSentenceOf(10000, folded.depth))
      act(() => void mounted.session.undo())
      expect(mounted.storedPorch()).toEqual(mounted.porch)
      expect(mounted.session.canUndo()).toBe(false)
    },
  )
})
