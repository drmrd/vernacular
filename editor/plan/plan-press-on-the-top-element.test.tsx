import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addDimension,
  addWall,
  createDimension,
  createFurnitureInstance,
  createUnderlay,
  placeFurniture,
  placeUnderlay,
  type Point,
  type ProjectCommand,
} from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { ViewToggles } from '../shell/view-toggles'
import { DOOR_CENTER, GROUND, mountDragPlan, STAIR_CENTER } from './plan-drag-test-support'

afterEach(() => vi.restoreAllMocks())

type Footprint = { width: number; depth: number }

function furniture(id: string, position: Point, footprint: Footprint): ProjectCommand {
  const assetRef = { scope: 'project', contentHash: 'deadbeef' } as const
  return placeFurniture(GROUND, createFurnitureInstance({ id, assetRef, position, footprint }))
}

/** The whole plan with the elements of `commands` added and the element of `selected` selected. */
function mountWith(selected: string, commands: readonly ProjectCommand[]) {
  const plan = mountDragPlan('furniture')
  act(() => commands.forEach((command) => plan.session.dispatch(command)))
  act(() => plan.selection.select(elementRefOf(selected)))
  return plan
}

type Plan = ReturnType<typeof mountWith>

const DRAG_BY: Point = { x: 600, y: -600 }
const draggedFrom = ({ x, y }: Point): Point => ({ x: x + DRAG_BY.x, y: y + DRAG_BY.y })

function expectAt(actual: Point, expected: Point): void {
  expect(actual.x).toBeCloseTo(expected.x)
  expect(actual.y).toBeCloseTo(expected.y)
}

const RUG_CENTER: Point = { x: 3000, y: -3000 }
const TABLE_CENTER: Point = { x: 3600, y: -3000 }
const rugPosition = (plan: Plan): Point =>
  plan.project().floors[0]!.furniture.find(({ id }) => id === 'rug')!.position

// The stair position is one corner of its footprint, which runs 1000 by 2400 from there.
const BARE_STAIR: Point = { x: 2000, y: 5000 }

const COVERED = [
  {
    covered: 'a rug under a table',
    selected: 'furniture:rug',
    commands: [
      furniture('rug', RUG_CENTER, { width: 3000, depth: 2000 }),
      furniture('table', TABLE_CENTER, { width: 1000, depth: 800 }),
    ],
    onTop: TABLE_CENTER,
    bare: { x: 2000, y: -3000 },
    position: rugPosition,
    start: RUG_CENTER,
  },
  {
    covered: 'a stair with a chair in its footprint',
    selected: 'stair:stair-a',
    commands: [furniture('stool', { x: 2000, y: 3900 }, { width: 600, depth: 600 })],
    onTop: { x: 2000, y: 3900 },
    bare: BARE_STAIR,
    position: (plan: Plan) => plan.stairPosition(),
    start: STAIR_CENTER,
  },
  {
    covered: 'a stair that a wall crosses',
    selected: 'stair:stair-a',
    commands: [addWall(GROUND, { x: 1000, y: 4200 }, { x: 3000, y: 4200 })],
    onTop: { x: 2000, y: 4200 },
    bare: BARE_STAIR,
    position: (plan: Plan) => plan.stairPosition(),
    start: STAIR_CENTER,
  },
]

describe.each(COVERED)('a drag of $covered, selected', (scene) => {
  it('moves nothing when it starts on the element on top', () => {
    const plan = mountWith(scene.selected, scene.commands)
    const sentBefore = [...plan.dispatchedTypes()]

    plan.drag(scene.onTop, draggedFrom(scene.onTop))

    expect(plan.dispatchedTypes()).toEqual(sentBefore)
  })

  it('moves the selected element when it starts on a bare part of it', () => {
    const plan = mountWith(scene.selected, scene.commands)

    plan.drag(scene.bare, draggedFrom(scene.bare))

    expectAt(scene.position(plan), draggedFrom(scene.start))
  })
})

describe('a drag along a selected door with a chair over half of it', () => {
  const HALF_UNDER_THE_CHAIR = [furniture('stool', { x: 1600, y: 0 }, { width: 800, depth: 800 })]
  const COVERED_JAMB: Point = { x: 1550, y: 0 }

  it('moves neither the door nor the chair when it starts on the chair', () => {
    const plan = mountWith('opening:door-a', HALF_UNDER_THE_CHAIR)
    const sentBefore = [...plan.dispatchedTypes()]

    plan.drag({ x: 1750, y: 0 }, { x: 3000, y: 0 })

    expect(plan.dispatchedTypes()).toEqual(sentBefore)
  })

  it('slides the door when it starts on the free half', () => {
    const plan = mountWith('opening:door-a', HALF_UNDER_THE_CHAIR)

    plan.drag({ x: 2250, y: 0 }, { x: 3250, y: 0 })

    expect(plan.door().position).toBeGreaterThan(DOOR_CENTER.x)
  })

  it('still resizes the door from the jamb handle under the chair', () => {
    const plan = mountWith('opening:door-a', HALF_UNDER_THE_CHAIR)

    plan.drag(COVERED_JAMB, { x: 1250, y: 0 })

    expect(plan.door().width).toBeCloseTo(1200)
  })
})

// An image of 6 m by 4 m whose top-left corner is at (0, -1000), with one closed room traced on it.
const SKETCH = {
  ...createUnderlay({
    image: { scope: 'project', contentHash: 'sha256-sketch' },
    width: 600,
    height: 400,
  }),
  id: 'sketch',
  placement: { offset: { x: 0, y: -1000 }, millimetersPerPixel: 10, rotation: 0 },
}
const ROOM_CORNERS: readonly Point[] = [
  { x: 500, y: -4000 },
  { x: 2500, y: -4000 },
  { x: 2500, y: -2000 },
  { x: 500, y: -2000 },
]
const TRACED_SKETCH = [
  placeUnderlay(GROUND, SKETCH),
  ...ROOM_CORNERS.map((corner, at) =>
    addWall(GROUND, corner, ROOM_CORNERS[(at + 1) % ROOM_CORNERS.length]!),
  ),
]

const sketchOffset = (plan: Plan): Point => plan.project().floors[0]!.underlays[0]!.placement.offset

describe('a drag of a selected underlay with a room traced on it', () => {
  it.each([
    { from: 'a wall', at: { x: 1500, y: -2000 } },
    { from: 'inside the room', at: { x: 1500, y: -3000 } },
  ])('moves nothing when it starts on $from', ({ at }) => {
    const plan = mountWith('underlay:sketch', TRACED_SKETCH)
    expect(plan.session.getSceneGraph().rooms).toHaveLength(1)
    const sentBefore = [...plan.dispatchedTypes()]

    plan.drag(at, draggedFrom(at))

    expect(plan.dispatchedTypes()).toEqual(sentBefore)
  })

  it('moves the image when it starts on a point of the image outside the room', () => {
    const plan = mountWith('underlay:sketch', TRACED_SKETCH)

    plan.drag({ x: 4500, y: -3000 }, draggedFrom({ x: 4500, y: -3000 }))

    expectAt(sketchOffset(plan), draggedFrom(SKETCH.placement.offset))
  })
})

describe('a drag from a dimension line that crosses a selected stair', () => {
  const ON_THE_LINE: Point = { x: 2000, y: 4200 }

  function mountWithDimension() {
    const plan = mountDragPlan('stair', { beside: <ViewToggles /> })
    const across = createDimension({
      id: 'across',
      start: { x: 1000, y: ON_THE_LINE.y },
      end: { x: 3000, y: ON_THE_LINE.y },
    })
    act(() => void plan.session.dispatch(addDimension(GROUND, across)))
    return plan
  }

  it('moves nothing while the dimensions are shown', () => {
    const plan = mountWithDimension()
    const sentBefore = [...plan.dispatchedTypes()]

    plan.drag(ON_THE_LINE, draggedFrom(ON_THE_LINE))

    expect(plan.dispatchedTypes()).toEqual(sentBefore)
  })

  it('moves the stair once the dimensions are hidden', () => {
    const plan = mountWithDimension()
    fireEvent.click(screen.getByRole('button', { name: 'Dimensions' }))

    plan.drag(ON_THE_LINE, draggedFrom(ON_THE_LINE))

    expectAt(plan.stairPosition(), draggedFrom(STAIR_CENTER))
  })
})
