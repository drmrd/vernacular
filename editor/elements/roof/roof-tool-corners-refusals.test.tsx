import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  ROOF_PLACED,
  mountInCorners,
  moveCandidateTo,
  press,
  pressAll,
  type Mounted,
} from './roof-tool-corners-test-support'
import {
  inMillimeters,
  liveRegionText,
  pressEscape,
  roofCorners,
} from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

const TOO_FEW_CORNERS = 'A roof needs at least three corners'
const TURNS_INWARD = 'A roof outline cannot turn inward'
const ALREADY_COVERED = 'A roof already covers that outline'
const NO_ROOF_FITS = 'No roof fits that outline'
const CORNER_CLEARED = 'Roof corner cleared'
const STEP_MM = 100

// Every point lies on open ground east of the invented house, where nothing snaps.
const at = (x: number, y: number): Point => ({ x, y })
const ROOF_ALREADY_THERE = [at(10000, 0), at(18000, 0), at(18000, 8000), at(10000, 8000)]
// An L, and a bow tie whose sides cross.
const L_SHAPE = [
  at(10000, 0),
  at(14000, 0),
  at(14000, 2000),
  at(12000, 2000),
  at(12000, 4000),
  at(10000, 4000),
]
const BOW_TIE = [at(10000, 0), at(14000, 4000), at(14000, 0), at(10000, 4000)]
const THE_SAME_ROOF_BEGUN_ELSEWHERE = [
  ...ROOF_ALREADY_THERE.slice(2),
  ...ROOF_ALREADY_THERE.slice(0, 2),
]
const INSIDE_THE_ROOF_ALREADY_THERE = [at(12000, 2000), at(15000, 2000), at(13500, 4000)]
// The apex lies 2 mm off the long side, which leaves the roof no face.
const THIN_TRIANGLE = [at(10000, 1000), at(16000, 1000), at(13000, 1002)]
// North of everything above, on whole steps of the candidate.
const FRESH_TRIANGLE = [at(10000, 10000), at(13000, 10000), at(11500, 13000)]

interface Refusal {
  readonly label: string
  readonly sentence: string
  readonly corners: readonly Point[]
  /** The outline of a roof placed first, which the outline above must not be hidden by. */
  readonly roofAlreadyThere?: readonly Point[]
}

const REFUSALS: readonly Refusal[] = [
  { label: 'two corners', sentence: TOO_FEW_CORNERS, corners: [at(10000, 1000), at(13000, 1000)] },
  { label: 'an L of six corners', sentence: TURNS_INWARD, corners: L_SHAPE },
  { label: 'four corners that cross', sentence: TURNS_INWARD, corners: BOW_TIE },
  {
    label: 'the outline of a standing roof, begun at another corner',
    sentence: ALREADY_COVERED,
    corners: THE_SAME_ROOF_BEGUN_ELSEWHERE,
    roofAlreadyThere: ROOF_ALREADY_THERE,
  },
  { label: 'a triangle too thin to roof', sentence: NO_ROOF_FITS, corners: THIN_TRIANGLE },
]

/**
 * The two ways to set a corner or close the outline: a press of the pointer, and Enter. Each says
 * where the corner went. Arrow keys step from the last corner pressed, so Enter sets a corner as
 * far from the point asked for as that corner is from a whole step of the candidate.
 */
const INPUTS = [
  {
    label: 'a press',
    setCornerAt: async (mounted: Mounted, point: Point): Promise<Point> => {
      mounted.pressAt(point)
      return point
    },
  },
  {
    label: 'Enter',
    setCornerAt: async (mounted: Mounted, point: Point): Promise<Point> => {
      await moveCandidateTo(mounted, point)
      await press('Enter')
      return mounted.candidate()!
    },
  },
] as const

type Input = (typeof INPUTS)[number]

const EVERY_REFUSAL_BY_EVERY_INPUT = REFUSALS.flatMap((refusal) =>
  INPUTS.map((input) => ({ ...refusal, input, inputLabel: input.label })),
)

/** Sets the corners by the pointer, then closes the outline on the first corner with `input`. */
async function refuseWith({ corners, roofAlreadyThere }: Refusal, input: Input) {
  const mounted = await mountInCorners()
  if (roofAlreadyThere !== undefined) pressAll(mounted, [...roofAlreadyThere, roofAlreadyThere[0]!])
  const before = { roofs: mounted.roofs(), dispatched: mounted.dispatched() }
  pressAll(mounted, corners)
  await input.setCornerAt(mounted, corners[0]!)
  return { mounted, before }
}

/** A point a few steps from `corner`, where the next corner of an outline can go. */
function nextToCorner(corner: Point): Point {
  return at(corner.x + 500, corner.y + 300)
}

function rounded(points: readonly Point[]): Point[] {
  // Adding 0 turns a rounded -0 into 0, which `toEqual` tells apart.
  return points.map(({ x, y }) => ({ x: Math.round(x) + 0, y: Math.round(y) + 0 }))
}

describe('an outline the Roof tool in Corners draws inside a standing roof', () => {
  it.each(INPUTS)('places a second roof when closed by $label', async (input) => {
    const mounted = await mountInCorners()
    pressAll(mounted, [...ROOF_ALREADY_THERE, ROOF_ALREADY_THERE[0]!])

    pressAll(mounted, INSIDE_THE_ROOF_ALREADY_THERE)
    await input.setCornerAt(mounted, INSIDE_THE_ROOF_ALREADY_THERE[0]!)

    expect(mounted.roofs()).toHaveLength(2)
    expect(planNotice()).toBeNull()
  })
})

describe('an outline the Roof tool in Corners refuses', () => {
  it.each(EVERY_REFUSAL_BY_EVERY_INPUT)(
    'for $label says "$sentence", places nothing, and keeps the corners when closed by $inputLabel',
    async (refusal) => {
      const { mounted, before } = await refuseWith(refusal, refusal.input)

      expect(planNotice()).toBe(refusal.sentence)
      expect(liveRegionText()).toBe(refusal.sentence)
      expect(mounted.roofs()).toEqual(before.roofs)
      expect(mounted.dispatched()).toEqual(before.dispatched)
      const asked = nextToCorner(refusal.corners[0]!)
      const next = await refusal.input.setCornerAt(mounted, asked)
      expect(Math.hypot(next.x - asked.x, next.y - asked.y)).toBeLessThan(STEP_MM)
      mounted.moveTo(next)
      expect(rounded(mounted.outlineCorners() ?? [])).toEqual(
        rounded([...refusal.corners, next, next]),
      )
    },
  )

  it.each(EVERY_REFUSAL_BY_EVERY_INPUT)(
    'for $label shows the outline of its corners together with the notice, closed by $inputLabel',
    async (refusal) => {
      const { mounted } = await refuseWith(refusal, refusal.input)

      const { corners, sentence } = refusal
      expect(planNotice()).toBe(sentence)
      const outline = rounded(mounted.outlineCorners() ?? [])
      expect(outline.slice(0, corners.length)).toEqual(rounded(corners))
    },
  )

  it.each(EVERY_REFUSAL_BY_EVERY_INPUT)(
    'for $label still shows the outline of its corners after the next pointer move, closed by $inputLabel',
    async (refusal) => {
      const { mounted } = await refuseWith(refusal, refusal.input)
      const next = nextToCorner(refusal.corners[0]!)

      mounted.moveTo(next)

      expect(rounded(mounted.outlineCorners() ?? [])).toEqual(rounded([...refusal.corners, next]))
    },
  )

  it.each(REFUSALS)('for $label keeps its notice while the pointer moves', async (refusal) => {
    const { mounted } = await refuseWith(refusal, INPUTS[0])

    mounted.moveTo(nextToCorner(refusal.corners[0]!))

    expect(planNotice()).toBe(refusal.sentence)
    expect(rounded(mounted.outlineCorners() ?? [])).toEqual(
      rounded([...refusal.corners, nextToCorner(refusal.corners[0]!)]),
    )
  })

  it.each(EVERY_REFUSAL_BY_EVERY_INPUT)(
    'for $label drops its notice at the next corner set by $inputLabel',
    async (refusal) => {
      const { mounted } = await refuseWith(refusal, refusal.input)

      await refusal.input.setCornerAt(mounted, nextToCorner(refusal.corners[0]!))

      expect(planNotice()).toBeNull()
      expect(liveRegionText()).not.toBe(refusal.sentence)
    },
  )

  it.each(EVERY_REFUSAL_BY_EVERY_INPUT)(
    'for $label is cleared by Escape, and the next outline set by $inputLabel places a roof',
    async (refusal) => {
      const { mounted, before } = await refuseWith(refusal, refusal.input)

      const { claimed } = await pressEscape()

      expect(claimed).toBe(true)
      expect(planNotice()).toBeNull()
      expect(liveRegionText()).toBe(CORNER_CLEARED)
      expect(mounted.outlineCorners()).toBeNull()
      const set: Point[] = []
      for (const corner of [...FRESH_TRIANGLE, FRESH_TRIANGLE[0]!])
        set.push(await refusal.input.setCornerAt(mounted, corner))
      expect(mounted.roofs()).toHaveLength(before.roofs.length + 1)
      expect(roofCorners(mounted.roofs().at(-1)!)).toEqual(inMillimeters(set.slice(0, 3)))
      expect(liveRegionText()).toBe(ROOF_PLACED)
      expect(planNotice()).toBeNull()
    },
  )
})

describe('two corners refused with the Roof tool in Corners', () => {
  it.each(INPUTS)(
    'are completed into a roof by a third corner and a close, set by $label',
    async (input) => {
      const [first, second] = REFUSALS[0]!.corners
      const third = at(11500, 3500)
      const { mounted } = await refuseWith(REFUSALS[0]!, input)

      await input.setCornerAt(mounted, third)
      await input.setCornerAt(mounted, first!)

      expect(mounted.roofs().map(roofCorners)).toEqual([inMillimeters([first!, second!, third])])
      expect(liveRegionText()).toBe(ROOF_PLACED)
      expect(planNotice()).toBeNull()
    },
  )
})
