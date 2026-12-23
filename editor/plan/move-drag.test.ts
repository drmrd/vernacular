import { describe, it, expect, expectTypeOf } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES, translateElements } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import type { Point, ProjectCommand, TRANSLATE_ELEMENTS } from '../../core'
import type { PreviewSegment } from './draw-plan'
import { dragReadout } from './drag-readout'
import {
  beginMoveDrag,
  IDLE_MOVE_DRAG,
  moveDragCommand,
  moveDragReadout,
  moveDragReadoutPoint,
} from './move-drag'

const ORIGIN = { x: 100, y: 100 }
const SEGMENTS: readonly PreviewSegment[] = [{ start: { x: 0, y: 0 }, end: { x: 200, y: 0 } }]
const ELEMENTS = [elementRefOf('wall:w1')]

const snapToFifties = (point: Point): Point => ({
  x: Math.round(point.x / 50) * 50,
  y: Math.round(point.y / 50) * 50,
})

describe('beginMoveDrag', () => {
  it('enters the dragging phase carrying the grab origin and the ghost segments', () => {
    const state = beginMoveDrag(ORIGIN, SEGMENTS)

    expect(state).toEqual({ phase: 'dragging', origin: ORIGIN, segments: SEGMENTS })
  })
})

describe('moveDragReadoutPoint', () => {
  it('returns the pointer unchanged while idle', () => {
    expect(moveDragReadoutPoint(IDLE_MOVE_DRAG, { x: 130, y: 100 })).toEqual({ x: 130, y: 100 })
  })

  it('returns the raw pointer while dragging without a snap resolver', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)

    expect(moveDragReadoutPoint(dragging, { x: 130, y: 100 })).toEqual({ x: 130, y: 100 })
  })

  it('shifts the pointer by the snapped representative-anchor delta while dragging', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)

    // Raw delta {30,0} → proposed anchor {30,0} snaps to {50,0} → effective delta {50,0}.
    expect(moveDragReadoutPoint(dragging, { x: 130, y: 100 }, snapToFifties)).toEqual({
      x: 150,
      y: 100,
    })
  })
})

describe('moveDragReadout', () => {
  it('shows no readout while idle', () => {
    expect(
      moveDragReadout(IDLE_MOVE_DRAG, { x: 130, y: 100 }, DEFAULT_METRIC_PREFERENCES),
    ).toBeUndefined()
  })

  it('reads the grab origin to the live pointer while dragging', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)
    const pointer = { x: 130, y: 220 }

    expect(moveDragReadout(dragging, pointer, DEFAULT_METRIC_PREFERENCES)).toEqual(
      dragReadout(ORIGIN, pointer, DEFAULT_METRIC_PREFERENCES),
    )
  })
})

describe('moveDragCommand', () => {
  it('gives a command whose type and parameters belong together', () => {
    expectTypeOf<NonNullable<ReturnType<typeof moveDragCommand>>>().toEqualTypeOf<
      ProjectCommand<typeof TRANSLATE_ELEMENTS>
    >()
  })

  it('gives a translate command for the pointer delta', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)

    const command = moveDragCommand(dragging, { x: 130, y: 100 }, { elements: ELEMENTS })

    expect(command).toEqual(translateElements(ELEMENTS, { x: 30, y: 0 }))
  })

  it('gives no command while idle', () => {
    expect(
      moveDragCommand(IDLE_MOVE_DRAG, { x: 130, y: 100 }, { elements: ELEMENTS }),
    ).toBeUndefined()
  })

  it('gives no command when the drag has zero delta', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)

    expect(moveDragCommand(dragging, ORIGIN, { elements: ELEMENTS })).toBeUndefined()
  })

  it('gives no command when no element moves', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)

    expect(moveDragCommand(dragging, { x: 130, y: 100 }, { elements: [] })).toBeUndefined()
  })

  it('gives the snapped delta rather than the raw pointer delta', () => {
    const dragging = beginMoveDrag(ORIGIN, SEGMENTS)

    // Raw delta {30,0} → proposed anchor {30,0} snaps to {50,0} → effective delta {50,0}.
    const command = moveDragCommand(
      dragging,
      { x: 130, y: 100 },
      { elements: ELEMENTS, snap: snapToFifties },
    )

    expect(command).toEqual(translateElements(ELEMENTS, { x: 50, y: 0 }))
  })
})
