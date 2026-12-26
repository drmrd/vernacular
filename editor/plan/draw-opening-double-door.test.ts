import { describe, it, expect } from 'vitest'
import { drawOpening, type DrawableOpening } from './draw-opening'
import { recordingContext } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { worldToScreen, type ScreenPoint, type Viewport } from './viewport'
import type { OpeningSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const VIEWPORT: Viewport = { scale: 0.05, offset: { x: 31, y: 47 } }
const CENTER = { x: 1000, y: 0 }
const DOOR_WIDTH_MM = 1626
const LEAF_WIDTH_MM = DOOR_WIDTH_MM / 2
const LEAF_LENGTH_PX = LEAF_WIDTH_MM * VIEWPORT.scale

const DOUBLE_DOOR: DrawableOpening = {
  node: sceneNode<OpeningSceneNode>({
    id: 'opening:a',
    kind: 'opening',
    floorId: 'f',
    type: 'double-swing-door',
    center: CENTER,
    along: { x: 1, y: 0 },
    normal: { x: 0, y: 1 },
    width: DOOR_WIDTH_MM,
    height: 2032,
    sillHeight: 0,
    hostThickness: 114,
    orientation: { hinge: 'start', facing: 'positive' },
  }),
  symbol: 'door-swing',
  double: true,
  selected: false,
}

function drawDoubleDoor() {
  const recorder = recordingContext()
  drawOpening(recorder.ctx, DOUBLE_DOOR, { viewport: VIEWPORT, palette: DEFAULT_PLAN_PALETTE })
  return recorder
}

function expectScreenPoint(actual: ScreenPoint, expected: ScreenPoint): void {
  expect(actual.x).toBeCloseTo(expected.x)
  expect(actual.y).toBeCloseTo(expected.y)
}

describe('drawOpening for a double door', () => {
  it('draws two arcs half the opening wide that meet at its middle', () => {
    const { arcs } = drawDoubleDoor()

    expect(arcs).toHaveLength(2)
    for (const arc of arcs) {
      expect(arc.radius).toBeCloseTo(LEAF_LENGTH_PX)
      const end = {
        x: arc.x + arc.radius * Math.cos(arc.endAngle),
        y: arc.y + arc.radius * Math.sin(arc.endAngle),
      }
      expectScreenPoint(end, worldToScreen(CENTER, VIEWPORT))
    }
  })

  it('draws from each jamb a leaf half as long as the opening is wide', () => {
    const { segments } = drawDoubleDoor()

    const leaves = segments.filter(
      ({ from, to }) =>
        Math.abs(Math.hypot(to[0] - from[0], to[1] - from[1]) - LEAF_LENGTH_PX) < 1e-6,
    )

    expect(leaves).toHaveLength(2)
    const hinges = leaves.map(({ from }) => ({ x: from[0], y: from[1] })).sort((a, b) => a.x - b.x)
    const jambs = [-LEAF_WIDTH_MM, LEAF_WIDTH_MM].map((offset) =>
      worldToScreen({ x: CENTER.x + offset, y: CENTER.y }, VIEWPORT),
    )
    hinges.forEach((hinge, index) => expectScreenPoint(hinge, jambs[index] as ScreenPoint))
  })
})
