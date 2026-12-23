import { describe, expect, it } from 'vitest'
import { colorFromHex, linePath, solidTreatment } from '../../core'
import type { SurfaceTreatment, WallSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawSurfacePaint } from './draw-surface-paint'
import type { SurfacePaintLayer } from './draw-surface-paint'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_SCALE, screenToWorld } from './viewport'
import type { Viewport } from './viewport'

// A muted sage finish, whose lowercase hex is the stroke style of a painted band.
const SAGE_HEX = '#9aa583'
// The brass accent of the highlighted face.
const ACCENT_HEX = '#b5894a'
const VIEWPORT: Viewport = { scale: DEFAULT_PLAN_SCALE }
const WALL_LENGTH_MM = 1000
// Half of the 114 mm sample wall: a face band lies this far from the centerline.
const FACE_MM = 57
const TOLERANCE_MM = 1e-6

const paintEveryFace = (): SurfaceTreatment => solidTreatment(colorFromHex(SAGE_HEX), 'matte')

/** The sample wall, 1000 mm long, from `from` to `to`, with the given open stretches. */
function wallWith(
  from: number,
  to: number,
  openStretches?: WallSceneNode['openStretches'],
): WallSceneNode {
  return sceneNode<WallSceneNode>({
    ...sampleWall,
    path: linePath({ x: from, y: 0 }, { x: to, y: 0 }),
    ...(openStretches === undefined ? {} : { openStretches }),
  })
}

interface Band {
  from: number
  to: number
  y: number
}

/** The recorded segments of one style, as the stretches of x they cover and the y they lie at, in plan millimeters. */
function bands(wall: WallSceneNode, layer: Partial<SurfacePaintLayer>, style: string): Band[] {
  const recorder = recordingContext()
  drawSurfacePaint(recorder.ctx, {
    walls: [wall],
    treatmentForFace: () => undefined,
    activeSurface: null,
    viewport: VIEWPORT,
    ...layer,
  })
  return recorder.segments
    .filter((segment) => segment.style === style)
    .map(({ from, to }) => {
      const a = screenToWorld({ x: from[0], y: from[1] }, VIEWPORT)
      const b = screenToWorld({ x: to[0], y: to[1] }, VIEWPORT)
      return { from: Math.min(a.x, b.x), to: Math.max(a.x, b.x), y: a.y }
    })
    .sort((a, b) => a.y - b.y || a.from - b.from)
}

function expectBands(actual: Band[], expected: Band[]): void {
  expect(actual).toHaveLength(expected.length)
  actual.forEach((band, index) => {
    expect(band.from).toBeCloseTo(expected[index]?.from ?? Number.NaN, 3)
    expect(band.to).toBeCloseTo(expected[index]?.to ?? Number.NaN, 3)
    expect(Math.abs(band.y - (expected[index]?.y ?? Number.NaN))).toBeLessThan(TOLERANCE_MM + 1e-3)
  })
}

const painted = { treatmentForFace: paintEveryFace }

describe('drawSurfacePaint at the open stretch of a bay', () => {
  it('breaks the band of each painted face at the open stretch, leaving one band for each standing piece', () => {
    // The wall runs 0 to 1000 along x and is open from 300 to 700. A band lies at y = 57 and y = -57.
    const wall = wallWith(0, WALL_LENGTH_MM, [{ from: 300, to: 700 }])

    expectBands(bands(wall, painted, SAGE_HEX), [
      { from: 0, to: 300, y: -FACE_MM },
      { from: 700, to: WALL_LENGTH_MM, y: -FACE_MM },
      { from: 0, to: 300, y: FACE_MM },
      { from: 700, to: WALL_LENGTH_MM, y: FACE_MM },
    ])
  })

  it('breaks the bands of a wall that is drawn from its end to its start at the same place', () => {
    // The wall starts at x = 1000, so an open stretch of 100 to 400 from its start is x from 600 to 900.
    const wall = wallWith(WALL_LENGTH_MM, 0, [{ from: 100, to: 400 }])

    expectBands(bands(wall, painted, SAGE_HEX), [
      { from: 0, to: 600, y: -FACE_MM },
      { from: 900, to: WALL_LENGTH_MM, y: -FACE_MM },
      { from: 0, to: 600, y: FACE_MM },
      { from: 900, to: WALL_LENGTH_MM, y: FACE_MM },
    ])
  })

  it('breaks the highlighted face band at the open stretch, as it breaks at a doorway', () => {
    const wall = wallWith(0, WALL_LENGTH_MM, [{ from: 300, to: 700 }])

    const accents = bands(
      wall,
      { highlightedSurface: { kind: 'wall-face', wallId: 'a', side: 'left' } },
      ACCENT_HEX,
    )

    expect(accents).toHaveLength(2)
    expect(accents.map(({ from, to }) => [from, to])).toEqual([
      [0, 300],
      [700, WALL_LENGTH_MM],
    ])
  })

  it('breaks the bands at each of two open stretches of one wall', () => {
    const wall = wallWith(0, WALL_LENGTH_MM, [
      { from: 100, to: 300 },
      { from: 600, to: 800 },
    ])

    const left = bands(wall, painted, SAGE_HEX).filter(({ y }) => y > 0)

    expect(left.map(({ from, to }) => [from, to])).toEqual([
      [0, 100],
      [300, 600],
      [800, WALL_LENGTH_MM],
    ])
  })
})

describe('drawSurfacePaint on a wall with no bay', () => {
  it.each([
    ['no open stretches', undefined],
    ['an empty list of open stretches', []],
  ])('keeps each band whole on a wall with %s', (_, openStretches) => {
    const wall = wallWith(0, WALL_LENGTH_MM, openStretches)

    expectBands(bands(wall, painted, SAGE_HEX), [
      { from: 0, to: WALL_LENGTH_MM, y: -FACE_MM },
      { from: 0, to: WALL_LENGTH_MM, y: FACE_MM },
    ])
  })
})
