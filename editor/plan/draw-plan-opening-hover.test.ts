import { describe, expect, it } from 'vitest'
import type { OpeningSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { drawPlan } from './draw-plan'
import { recordingContext } from './draw-plan-test-fixtures'
import { DEFAULT_PLAN_PALETTE } from './plan-palette'
import { DEFAULT_PLAN_SCALE, worldToScreen } from './viewport'

const VIEWPORT = { scale: DEFAULT_PLAN_SCALE, offset: { x: 0, y: 0 } }

const DOOR = sceneNode<OpeningSceneNode>({
  id: 'opening:door',
  kind: 'opening',
  floorId: 'floor-ground',
  type: 'single-swing-door',
  center: { x: 500, y: 0 },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: 1 },
  width: 800,
  height: 2032,
  sillHeight: 0,
  hostThickness: 114,
  orientation: { hinge: 'start', facing: 'positive' },
})

const DOOR_CORNERS = [
  { x: 100, y: -57 },
  { x: 900, y: -57 },
  { x: 900, y: 57 },
  { x: 100, y: 57 },
]

function hoverRings(hoveredId?: string) {
  const recorder = recordingContext()
  drawPlan(recorder.ctx, {
    walls: [],
    rooms: [],
    openings: [{ node: DOOR, symbol: 'door-swing', double: false, selected: false }],
    viewport: VIEWPORT,
    width: 800,
    height: 600,
    selectedIds: new Set(),
    ...(hoveredId !== undefined && { hoveredId }),
  })
  return recorder.paintedPaths
    .filter(({ paint, style }) => paint === 'stroke' && style === DEFAULT_PLAN_PALETTE.hover)
    .flatMap(({ rings }) => rings)
}

describe('drawPlan of a hovered opening', () => {
  it('outlines the opening with one ring through the four corners of its footprint', () => {
    const rings = hoverRings(DOOR.id)

    expect(rings).toHaveLength(1)
    expect(new Set(rings[0]!.map(([x, y]) => `${x},${y}`))).toEqual(
      new Set(
        DOOR_CORNERS.map((corner) => {
          const { x, y } = worldToScreen(corner, VIEWPORT)
          return `${x},${y}`
        }),
      ),
    )
  })

  it('outlines nothing when no element is hovered', () => {
    expect(hoverRings()).toEqual([])
  })
})
