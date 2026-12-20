import { describe, expect, it } from 'vitest'
import { colorFromHex, linePath, solidTreatment, type WallSceneNode } from '../../core'
import { drawPlan } from './draw-plan'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { worldToScreen } from './viewport'

const SAGE = '#9aa583'
const ACCENT = '#b5894a'
const VIEWPORT = { scale: 0.125, offset: { x: 150, y: 100 } }
const HALF_THICKNESS_MM = 60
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

function faceBand([start, end]: Interval, y: number) {
  const from = worldToScreen({ x: start, y }, VIEWPORT)
  const to = worldToScreen({ x: end, y }, VIEWPORT)
  return { from: [from.x, from.y], to: [to.x, to.y] }
}

type Band = ReturnType<typeof faceBand>

/** The bands of one stroke style, with the bands that meet end to end joined, left to right. */
function bandsOf(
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
  const ordered = recorder.segments
    .filter((segment) => segment.style === style)
    .map(({ from, to }) => (from[0] < to[0] ? { from, to } : { from: to, to: from }))
    .sort((a, b) => a.from[0] - b.from[0])
  return ordered.reduce<Band[]>((joined, band) => {
    const last = joined[joined.length - 1]
    if (last === undefined || band.from[0] > (last.to[0] ?? 0)) return [...joined, band]
    return [...joined.slice(0, -1), { from: last.from, to: band.to }]
  }, [])
}

const BOTH_SIDES_OF_THE_OPEN_STRETCH = [
  faceBand([0, 600], HALF_THICKNESS_MM),
  faceBand([2400, 8000], HALF_THICKNESS_MM),
]

describe('the plan of a wall that is open at a bay and shares a stretch with another wall', () => {
  it('paints the face of the owner on both sides of the open stretch and nowhere in it', () => {
    const bands = bandsOf(SAGE, {
      activeSurface: null,
      treatmentForFace: (wallId, side) =>
        wallId === 'south' && side === 'left' ? SAGE_TREATMENT : undefined,
    })

    expect(bands).toEqual(BOTH_SIDES_OF_THE_OPEN_STRETCH)
  })

  it('highlights the face of the owner on both sides of the open stretch and nowhere in it', () => {
    const surface = { kind: 'wall-face', wallId: 'south', side: 'left' } as const

    const bands = bandsOf(ACCENT, {
      activeSurface: null,
      highlightedSurface: surface,
      treatmentForFace: () => undefined,
    })

    expect(bands).toEqual(BOTH_SIDES_OF_THE_OPEN_STRETCH)
  })
})
