import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Point } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { EditLayerPanel } from '../tools/edit-layer-panel'
import {
  CHAIR_CENTER,
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  mountDragPlan,
  WALL_END,
  WALL_START,
  type DraggableKind,
} from './plan-drag-test-support'
import { press } from './plan-keyboard-test-support'

afterEach(() => vi.restoreAllMocks())

const END_JAMB: Point = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / 2, y: 0 }

/** The whole plan beside the chips of the edit layer selector, with one element selected. */
function mountWithLayers(kind: DraggableKind) {
  const plan = mountDragPlan(kind, { beside: <EditLayerPanel /> })
  const choose = (layer: string) => fireEvent.click(screen.getByRole('radio', { name: layer }))
  const selected = () => [...plan.selection.getSelectedIds()]
  return { ...plan, choose, selected }
}

describe('a selected chair on another layer', () => {
  it('stays where it is under Walls when it is dragged, and stays selected', () => {
    const plan = mountWithLayers('furniture')
    plan.choose('Walls')

    plan.drag(CHAIR_CENTER, { x: 4500, y: 2500 })

    expect(plan.dispatchedTypes()).toEqual([])
    expect(plan.selected()).toEqual(['furniture:chair-a'])
  })

  it.each(['Decor', 'All'])('moves again once the layer is back to %s', (layer) => {
    const plan = mountWithLayers('furniture')
    plan.choose('Walls')
    plan.choose(layer)

    plan.drag(CHAIR_CENTER, { x: 4500, y: 2500 })

    expect(plan.chairPosition().x).toBeCloseTo(4500)
    expect(plan.chairPosition().y).toBeCloseTo(2500)
    expect(plan.selected()).toEqual(['furniture:chair-a'])
  })

  it('still moves with an arrow key under Walls', async () => {
    const plan = mountWithLayers('furniture')
    plan.choose('Walls')

    await press('ArrowRight')

    expect(plan.chairPosition().x).toBeGreaterThan(CHAIR_CENTER.x)
  })
})

describe('a selected door on another layer', () => {
  it.each([
    { gesture: 'slide', from: DOOR_CENTER, to: { x: 3000, y: 0 } },
    { gesture: 'resize', from: END_JAMB, to: { x: 2800, y: 0 } },
  ])('does not $gesture under Walls', ({ from, to }) => {
    const plan = mountWithLayers('opening')
    plan.choose('Walls')

    plan.drag(from, to)

    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('has its jamb handles painted under All and not under Walls', () => {
    const plan = mountWithLayers('opening')
    expect(plan.handlePaintedAt(END_JAMB)).toBe(true)

    plan.choose('Walls')

    expect(plan.handlePaintedAt(END_JAMB)).toBe(false)
  })

  it('slides under Openings', () => {
    const plan = mountWithLayers('opening')
    plan.choose('Openings')

    plan.drag(DOOR_CENTER, { x: 3000, y: 0 })

    expect(plan.door().position).toBeCloseTo(3000)
  })

  it('resizes along its host wall under Openings, which holds no wall', () => {
    const plan = mountWithLayers('opening')
    plan.choose('Openings')

    plan.drag(END_JAMB, { x: 2800, y: 0 })

    expect(plan.door().width).toBeGreaterThan(DOOR_WIDTH_MM)
  })
})

describe('a selected wall under Furniture', () => {
  it('keeps its end where it is when the end is dragged', () => {
    const plan = mountWithLayers('wall')
    plan.choose('Decor')

    plan.drag(WALL_END, { x: WALL_END.x, y: 1000 })

    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('has its end handles painted under All and not under Furniture', () => {
    const plan = mountWithLayers('wall')
    const painted = () => [WALL_START, WALL_END].map((end) => plan.handlePaintedAt(end))
    expect(painted()).toEqual([true, true])

    plan.choose('Decor')

    expect(painted()).toEqual([false, false])
  })
})

describe('a drag of a selected wall and chair under Walls', () => {
  it('moves the wall and leaves the chair', () => {
    const plan = mountWithLayers('wall')
    const chair = elementRefOf('furniture:chair-a')
    act(() => plan.selection.setSelection([elementRefOf('wall:wall-a'), chair]))
    plan.choose('Walls')

    plan.drag({ x: 4500, y: 0 }, { x: 4500, y: -1000 })

    expect(plan.wallEnd().x).toBeCloseTo(WALL_END.x)
    expect(plan.wallEnd().y).toBeCloseTo(-1000)
    expect(plan.chairPosition()).toEqual(CHAIR_CENTER)
  })
})
