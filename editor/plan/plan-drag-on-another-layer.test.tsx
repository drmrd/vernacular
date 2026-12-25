import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSurfaceSelection, type SurfaceSelectionStore } from '../../bridge'
import { addWall, createFurnitureInstance, placeFurniture, type Point } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { EditLayerPanel } from '../tools/edit-layer-panel'
import {
  CHAIR_CENTER,
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  GROUND,
  mountDragPlan,
  STAIR_CENTER,
  UPPER,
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

describe('a drag from a stool that stands in the footprint of a selected stair', () => {
  const STOOL: Point = { x: 2000, y: 3900 }

  it('moves the stair and leaves the stool under Walls, where the stool cannot be hit', () => {
    const plan = mountWithLayers('stair')
    const stool = createFurnitureInstance({
      id: 'stool',
      assetRef: { scope: 'project', contentHash: 'deadbeef' },
      position: STOOL,
      footprint: { width: 600, depth: 600 },
    })
    act(() => void plan.session.dispatch(placeFurniture(GROUND, stool)))
    plan.choose('Walls')

    plan.drag(STOOL, { x: 2600, y: 3300 })

    expect(plan.stairPosition().x).toBeCloseTo(STAIR_CENTER.x + 600)
    expect(plan.stairPosition().y).toBeCloseTo(STAIR_CENTER.y - 600)
    expect(plan.project().floors[0]!.furniture[1]!.position).toEqual(STOOL)
  })
})

describe('a drag of a selected wall and a wall of the floor above under Walls', () => {
  it('moves both walls by the same amount', () => {
    const plan = mountWithLayers('wall')
    act(() => void plan.session.dispatch(addWall(UPPER, { x: 0, y: 6000 }, { x: 3000, y: 6000 })))
    const upperEnd = () => plan.project().floors[1]!.walls[0]!.end
    const upperRef = elementRefOf(`wall:${plan.project().floors[1]!.walls[0]!.id}`)
    act(() => plan.selection.setSelection([elementRefOf('wall:wall-a'), upperRef]))
    plan.choose('Walls')

    plan.drag({ x: 4500, y: 0 }, { x: 4500, y: -1000 })

    expect(plan.wallEnd().y).toBeCloseTo(-1000)
    expect(upperEnd().x).toBeCloseTo(3000)
    expect(upperEnd().y).toBeCloseTo(5000)
  })
})

describe('a pointer move over a face of the selected wall', () => {
  const ON_A_FACE: Point = { x: 4500, y: 40 }

  function mountWithHighlight() {
    const probed: { surfaces?: SurfaceSelectionStore } = {}
    function SurfaceProbe(): null {
      probed.surfaces = useSurfaceSelection()
      return null
    }
    const plan = mountDragPlan('wall', {
      beside: (
        <>
          <EditLayerPanel />
          <SurfaceProbe />
        </>
      ),
    })
    const highlighted = () => probed.surfaces!.getHighlightedSurface()
    return { ...plan, highlighted }
  }

  it('highlights the face under All', () => {
    const plan = mountWithHighlight()

    plan.moveTo(ON_A_FACE)

    expect(plan.highlighted()).toMatchObject({ kind: 'wall-face', wallId: 'wall-a' })
  })

  it('highlights nothing under Decor', () => {
    const plan = mountWithHighlight()
    fireEvent.click(screen.getByRole('radio', { name: 'Decor' }))

    plan.moveTo(ON_A_FACE)

    expect(plan.highlighted()).toBeNull()
  })
})
