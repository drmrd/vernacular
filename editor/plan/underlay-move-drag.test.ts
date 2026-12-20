import { describe, it, expect, expectTypeOf } from 'vitest'
import {
  MOVE_UNDERLAY,
  UNDERLAY_NODE_PREFIX,
  type ProjectCommand,
  type UnderlaySceneNode,
} from '../../core'
import type { DrawableUnderlay } from './draw-underlay'
import {
  beginUnderlayMoveDrag,
  endUnderlayMoveDrag,
  IDLE_UNDERLAY_MOVE_DRAG,
  previewUnderlayMoveDrag,
  updateUnderlayMoveDrag,
  type UnderlayMoveDragResult,
} from './underlay-move-drag'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const ORIGIN = { x: 100, y: 100 }
const UNDERLAY_ID = 'u1'
const FLOOR_ID = 'floor-1'

describe('beginUnderlayMoveDrag', () => {
  it('enters the dragging phase carrying the grab origin and the underlay id', () => {
    const state = beginUnderlayMoveDrag(ORIGIN, UNDERLAY_ID)

    expect(state).toEqual({
      phase: 'dragging',
      origin: ORIGIN,
      pointer: ORIGIN,
      underlayId: UNDERLAY_ID,
    })
  })
})

function drawable(underlayId: string, offset: { x: number; y: number }): DrawableUnderlay {
  const node: UnderlaySceneNode = sceneNode<UnderlaySceneNode>({
    id: `${UNDERLAY_NODE_PREFIX}${underlayId}`,
    kind: 'underlay',
    floorId: FLOOR_ID,
    source: { kind: 'raster', image: { scope: 'project', contentHash: 'sha256-abc' } },
    width: 800,
    height: 600,
    placement: { offset, millimetersPerPixel: 10, rotation: 0 },
    opacity: 0.6,
    visible: true,
  })
  return { node, image: { width: node.width, height: node.height } }
}

describe('previewUnderlayMoveDrag', () => {
  const grabbed = drawable(UNDERLAY_ID, { x: 1000, y: 500 })
  const other = drawable('u2', { x: -200, y: 300 })

  it('offsets only the grabbed underlay by the pointer delta from the grab origin', () => {
    const dragging = updateUnderlayMoveDrag(beginUnderlayMoveDrag(ORIGIN, UNDERLAY_ID), {
      x: 130,
      y: 70,
    })

    const preview = previewUnderlayMoveDrag([other, grabbed], dragging)

    expect(preview).toEqual([
      other,
      {
        ...grabbed,
        node: {
          ...grabbed.node,
          placement: { ...grabbed.node.placement, offset: { x: 1030, y: 470 } },
        },
      },
    ])
    expect(preview[0]).toBe(other)
  })

  it('does not mutate the input drawables', () => {
    const dragging = updateUnderlayMoveDrag(beginUnderlayMoveDrag(ORIGIN, UNDERLAY_ID), {
      x: 130,
      y: 70,
    })

    previewUnderlayMoveDrag([grabbed], dragging)

    expect(grabbed.node.placement.offset).toEqual({ x: 1000, y: 500 })
  })

  it.each([
    ['idle', IDLE_UNDERLAY_MOVE_DRAG],
    ['dragging at zero delta', beginUnderlayMoveDrag(ORIGIN, UNDERLAY_ID)],
  ])('returns the input array itself when %s', (_name, state) => {
    const underlays = [grabbed, other]

    expect(previewUnderlayMoveDrag(underlays, state)).toBe(underlays)
  })
})

describe('endUnderlayMoveDrag', () => {
  it('gives a command whose type and parameters belong together', () => {
    expectTypeOf<NonNullable<UnderlayMoveDragResult['command']>>().toEqualTypeOf<
      ProjectCommand<typeof MOVE_UNDERLAY>
    >()
  })

  it('returns to idle and emits a move command for the pointer delta', () => {
    const dragging = beginUnderlayMoveDrag(ORIGIN, UNDERLAY_ID)

    const result = endUnderlayMoveDrag(dragging, { x: 130, y: 70 }, FLOOR_ID)

    expect(result.state.phase).toBe('idle')
    expect(result.command?.type).toBe(MOVE_UNDERLAY)
    expect(result.command?.params).toEqual({
      floorId: 'floor-1',
      underlayId: 'u1',
      delta: { x: 30, y: -30 },
    })
  })

  it('returns to idle without a command when the drag has zero delta', () => {
    const dragging = beginUnderlayMoveDrag(ORIGIN, UNDERLAY_ID)

    const result = endUnderlayMoveDrag(dragging, ORIGIN, FLOOR_ID)

    expect(result.state.phase).toBe('idle')
    expect(result.command).toBeUndefined()
  })

  it('stays idle and emits no command when not dragging', () => {
    const result = endUnderlayMoveDrag(IDLE_UNDERLAY_MOVE_DRAG, { x: 130, y: 70 }, FLOOR_ID)

    expect(result.state).toBe(IDLE_UNDERLAY_MOVE_DRAG)
    expect(result.command).toBeUndefined()
  })
})
