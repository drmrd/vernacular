import { describe, expect, it } from 'vitest'
import { colorFromHex, linePath, solidTreatment, type WallSceneNode } from '../../core'
import { drawPlan } from './draw-plan'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { boxesAlongX, fillsOf, type Box } from './face-strip-test-support'

const SAGE = '#9aa583'
const ACCENT = '#b5894a'
const VIEWPORT = { scale: 0.125, offset: { x: 150, y: 100 } }
const HALF_THICKNESS_MM = 60
// At this scale a finish reaches 4.25 px, or 34 mm, from its face and the highlight
// mark 7.25 px, or 58 mm.
const FINISH_REACH_MM = 34
const MARK_REACH_MM = 58
const SAGE_TREATMENT = solidTreatment(colorFromHex(SAGE), 'matte')

type Interval = readonly [start: number, end: number]

/** The south wall runs 0 to 8000 and a bay 1800 wide leaves it open from 600 to 2400. */
const SOUTH: WallSceneNode = {
  ...sampleWall,
  id: 'wall:south',
  path: linePath({ x: 0, y: 0 }, { x: 8000, y: 0 }),
  thickness: 120,
  openStretches: [{ from: 600, to: 2400 }],
}

/** A second wall on the same line from 6500 to 8000: the south wall owns what both stand on. */
const SHARING: WallSceneNode = {
  ...sampleWall,
  id: 'wall:sharing',
  path: linePath({ x: 6500, y: 0 }, { x: 8000, y: 0 }),
  thickness: 120,
}

/** A strip over an interval of the face at y = 60, between two distances out from it. */
function beside([from, to]: Interval, [fromMm, toMm]: Interval): Box {
  return { from, to, near: HALF_THICKNESS_MM + fromMm, far: HALF_THICKNESS_MM + toMm }
}

/** The fills of one style, with those that meet end to end joined, left to right. */
function stripsOf(
  style: string,
  surfacePaint: NonNullable<Parameters<typeof drawPlan>[1]['surfacePaint']>,
) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [SOUTH, SHARING],
    viewport: VIEWPORT,
    width: 1200,
    height: 600,
    selectedIds: new Set(),
    surfacePaint,
  })
  return boxesAlongX(fillsOf(recorder, style, VIEWPORT)).reduce<Box[]>((joined, strip) => {
    const last = joined[joined.length - 1]
    const meets = last?.near === strip.near && last.far === strip.far && strip.from <= last.to
    if (last === undefined || !meets) return [...joined, strip]
    return [...joined.slice(0, -1), { ...last, to: strip.to }]
  }, [])
}

const bothSidesOfTheOpenStretch = (reach: Interval) => [
  beside([0, 600], reach),
  beside([2400, 8000], reach),
]

describe('the plan of a wall that is open at a bay and shares a stretch with another wall', () => {
  it('paints the face of the owner on both sides of the open stretch and nowhere in it', () => {
    const strips = stripsOf(SAGE, {
      activeSurface: null,
      treatmentForFace: (wallId, side) =>
        wallId === 'south' && side === 'left' ? SAGE_TREATMENT : undefined,
    })

    expect(strips).toEqual(bothSidesOfTheOpenStretch([0, FINISH_REACH_MM]))
  })

  it('highlights the face of the owner on both sides of the open stretch and nowhere in it', () => {
    const surface = { kind: 'wall-face', wallId: 'south', side: 'left' } as const

    const marks = stripsOf(ACCENT, {
      activeSurface: null,
      highlightedSurface: surface,
      treatmentForFace: () => undefined,
    })

    expect(marks).toEqual(bothSidesOfTheOpenStretch([FINISH_REACH_MM, MARK_REACH_MM]))
  })
})
