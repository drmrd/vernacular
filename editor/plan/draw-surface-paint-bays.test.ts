import { describe, expect, it } from 'vitest'
import { colorFromHex, linePath, solidTreatment } from '../../core'
import type { SurfaceTreatment, WallSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawSurfacePaint } from './draw-surface-paint'
import type { SurfacePaintLayer } from './draw-surface-paint'
import { recordingContext, sampleWall } from './draw-plan-test-fixtures'
import { boxesAlongX, fillsOf, stripWallsOf, type Box } from './face-strip-test-support'
import { DEFAULT_PLAN_SCALE } from './viewport'
import type { Viewport } from './viewport'

// A muted sage finish, whose lowercase hex is the fill style of a painted strip.
const SAGE_HEX = '#9aa583'
// The brass accent of the highlighted-face mark.
const ACCENT_HEX = '#b5894a'
const VIEWPORT: Viewport = { scale: DEFAULT_PLAN_SCALE }
const WALL_LENGTH_MM = 1000
// Half of the 114 mm sample wall: a face strip starts this far from the centerline.
const FACE_MM = 57
// A finish reaches 4.25 px from its face, as millimeters here.
const FINISH_REACH_MM = 4.25 / DEFAULT_PLAN_SCALE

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

/** The finish strip over `from` to `to` beside the face at `faceY`. */
function finishStrip(from: number, to: number, faceY: number): Box {
  return { from, to, near: faceY, far: faceY + Math.sign(faceY) * FINISH_REACH_MM }
}

/** The fills of one style, as the stretches of x they cover and the y they span, in plan millimeters. */
function strips(wall: WallSceneNode, layer: Partial<SurfacePaintLayer>, style: string): Box[] {
  const recorder = recordingContext()
  drawSurfacePaint(recorder.ctx, {
    walls: [wall],
    stripWalls: stripWallsOf([wall]),
    treatmentForFace: () => undefined,
    activeSurface: null,
    viewport: VIEWPORT,
    ...layer,
  })
  return boxesAlongX(fillsOf(recorder, style, VIEWPORT))
}

const painted = { treatmentForFace: paintEveryFace }

describe('drawSurfacePaint at the open stretch of a bay', () => {
  it('breaks the strip of each painted face at the open stretch, leaving one for each standing piece', () => {
    // The wall runs 0 to 1000 along x and is open from 300 to 700. Its faces lie at y = 57 and -57.
    const wall = wallWith(0, WALL_LENGTH_MM, [{ from: 300, to: 700 }])

    expect(strips(wall, painted, SAGE_HEX)).toEqual([
      finishStrip(0, 300, -FACE_MM),
      finishStrip(700, WALL_LENGTH_MM, -FACE_MM),
      finishStrip(0, 300, FACE_MM),
      finishStrip(700, WALL_LENGTH_MM, FACE_MM),
    ])
  })

  it('breaks the strips of a wall that is drawn from its end to its start at the same place', () => {
    // The wall starts at x = 1000, so an open stretch of 100 to 400 from its start is x from 600 to 900.
    const wall = wallWith(WALL_LENGTH_MM, 0, [{ from: 100, to: 400 }])

    expect(strips(wall, painted, SAGE_HEX)).toEqual([
      finishStrip(0, 600, -FACE_MM),
      finishStrip(900, WALL_LENGTH_MM, -FACE_MM),
      finishStrip(0, 600, FACE_MM),
      finishStrip(900, WALL_LENGTH_MM, FACE_MM),
    ])
  })

  it('breaks the highlighted face mark at the open stretch, as it breaks at a doorway', () => {
    const wall = wallWith(0, WALL_LENGTH_MM, [{ from: 300, to: 700 }])

    const accents = strips(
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

  it('breaks the strips at each of two open stretches of one wall', () => {
    const wall = wallWith(0, WALL_LENGTH_MM, [
      { from: 100, to: 300 },
      { from: 600, to: 800 },
    ])

    const left = strips(wall, painted, SAGE_HEX).filter(({ near }) => near > 0)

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
  ])('keeps each strip whole on a wall with %s', (_, openStretches) => {
    const wall = wallWith(0, WALL_LENGTH_MM, openStretches)

    expect(strips(wall, painted, SAGE_HEX)).toEqual([
      finishStrip(0, WALL_LENGTH_MM, -FACE_MM),
      finishStrip(0, WALL_LENGTH_MM, FACE_MM),
    ])
  })
})
