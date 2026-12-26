import { act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { addChimney, createChimney, createUnderlay, placeUnderlay, type Point } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import {
  cancelPointer,
  CHAIR_CENTER,
  DOOR_CENTER,
  DOOR_WIDTH_MM,
  GROUND,
  mountDragPlan,
  STAIR_CENTER,
  WALL_END,
  type DraggableKind,
} from './plan-drag-test-support'
import { pressEscape } from './plan-keyboard-test-support'
import type { PressOptions } from './plan-pointer-test-support'

afterEach(() => vi.restoreAllMocks())

const SHIFT: PressOptions = { shiftKey: true }

type Plan = ReturnType<typeof mountDragPlan>

const selectedIds = (plan: Plan): string[] => [...plan.selection.getSelectedIds()]

function select(plan: Plan, keys: readonly string[]): void {
  act(() => plan.selection.setSelection(keys.map((key) => elementRefOf(key))))
}

/** A press and release at one point with no move between them. */
function click(plan: Plan, at: Point, options: PressOptions = {}): void {
  plan.pressDown(at, options)
  plan.release(at, options)
}

const STACK_CENTER: Point = { x: 5000, y: 4000 }
// An image of 6 m by 4 m from y = -5000 to y = -1000, clear of every other element.
const SKETCH = {
  ...createUnderlay({
    image: { scope: 'project', contentHash: 'sha256-sketch' },
    width: 600,
    height: 400,
  }),
  id: 'sketch',
  placement: { offset: { x: 0, y: -1000 }, millimetersPerPixel: 10, rotation: 0 },
}

/** The drag plan with a chimney stack and an underlay added, and `selected` alone selected. */
function mountWithExtras(selected: string) {
  const plan = mountDragPlan('wall')
  const stack = createChimney({
    id: 'stack-a',
    position: STACK_CENTER,
    width: 1200,
    depth: 1200,
    baseFloorId: GROUND,
  })
  act(() => void plan.session.dispatch(addChimney(stack)))
  act(() => void plan.session.dispatch(placeUnderlay(GROUND, SKETCH)))
  select(plan, [selected])
  return { ...plan, sentBefore: [...plan.dispatchedTypes()] }
}

const LONE_ELEMENTS = [
  { element: 'wall', key: 'wall:wall-a', at: { x: 4500, y: 0 } },
  { element: 'opening', key: 'opening:door-a', at: DOOR_CENTER },
  { element: 'piece of furniture', key: 'furniture:chair-a', at: CHAIR_CENTER },
  { element: 'stair', key: 'stair:stair-a', at: { x: 2000, y: 4000 } },
  { element: 'chimney stack', key: 'chimney:stack-a', at: { x: 5300, y: 4300 } },
  { element: 'underlay', key: 'underlay:sketch', at: { x: 3000, y: -2500 } },
]

describe.each(LONE_ELEMENTS)('a click on the only selected element, a $element', ({ key, at }) => {
  it('takes it out of the selection with Shift and sends no command', () => {
    const plan = mountWithExtras(key)

    click(plan, at, SHIFT)

    expect(selectedIds(plan)).toEqual([])
    expect(plan.dispatchedTypes()).toEqual(plan.sentBefore)
  })

  it('leaves it selected without Shift and sends no command', () => {
    const plan = mountWithExtras(key)

    click(plan, at)

    expect(selectedIds(plan)).toEqual([key])
    expect(plan.dispatchedTypes()).toEqual(plan.sentBefore)
  })
})

const GROUP = ['wall:wall-a', 'furniture:chair-a', 'stair:stair-a']
const THE_CHAIR = ['furniture:chair-a']
const ALL_BUT_THE_CHAIR = ['wall:wall-a', 'stair:stair-a']

function mountWithGroup() {
  const plan = mountDragPlan('wall')
  select(plan, GROUP)
  return plan
}

describe('a press on one member of a selected group', () => {
  it('selects that member alone when it is released without a drag', () => {
    const plan = mountWithGroup()

    click(plan, CHAIR_CENTER)

    expect(selectedIds(plan)).toEqual(THE_CHAIR)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('takes that member out of the group when it is Shift-clicked', () => {
    const plan = mountWithGroup()

    click(plan, CHAIR_CENTER, SHIFT)

    expect(selectedIds(plan)).toEqual(ALL_BUT_THE_CHAIR)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it('moves the whole group in one command when it becomes a drag, and keeps it selected', () => {
    const plan = mountWithGroup()

    plan.drag(CHAIR_CENTER, { x: 4000, y: 3000 })

    expect(plan.dispatchedTypes()).toHaveLength(1)
    expect(plan.wallEnd().y).toBeCloseTo(WALL_END.y + 1000)
    expect(plan.chairPosition().y).toBeCloseTo(CHAIR_CENTER.y + 1000)
    expect(plan.stairPosition().y).toBeCloseTo(STAIR_CENTER.y + 1000)
    expect(selectedIds(plan)).toEqual(GROUP)
  })

  it('is a click where it was pressed when the pointer strays 2 px before the release', () => {
    const plan = mountWithGroup()
    // 2 px is 25 mm at this zoom: the press is on the chair and the release is just off it.
    const insideTheEdge = { x: 4390, y: 2000 }
    const pastTheEdge = { x: 4415, y: 2000 }

    plan.pressDown(insideTheEdge)
    plan.dragTo(pastTheEdge)
    plan.release(pastTheEdge)

    expect(selectedIds(plan)).toEqual(THE_CHAIR)
    expect(plan.dispatchedTypes()).toEqual([])
  })

  it.each([
    { held: 'only from after the press', press: {}, release: SHIFT, left: ALL_BUT_THE_CHAIR },
    { held: 'until before the release', press: SHIFT, release: {}, left: THE_CHAIR },
  ])('reads Shift at the release when it is held $held', ({ press, release, left }) => {
    const plan = mountWithGroup()

    plan.pressDown(CHAIR_CENTER, press)
    plan.release(CHAIR_CENTER, release)

    expect(selectedIds(plan)).toEqual(left)
  })
})

const END_JAMB: Point = { x: DOOR_CENTER.x + DOOR_WIDTH_MM / 2, y: 0 }

const HANDLES: readonly {
  handle: string
  kind: DraggableKind
  key: string
  at: Point
}[] = [
  { handle: 'end handle of the selected wall', kind: 'wall', key: 'wall:wall-a', at: WALL_END },
  { handle: 'jamb handle of the door', kind: 'opening', key: 'opening:door-a', at: END_JAMB },
]

describe.each(HANDLES)('a press on the $handle released without a drag', ({ kind, key, at }) => {
  it.each([
    { shift: 'without Shift', options: {} },
    { shift: 'with Shift', options: SHIFT },
  ])('changes neither the selection nor the document $shift', ({ options }) => {
    const plan = mountDragPlan(kind)
    expect(plan.handlePaintedAt(at)).toBe(true)

    click(plan, at, options)

    expect(selectedIds(plan)).toEqual([key])
    expect(plan.dispatchedTypes()).toEqual([])
  })
})

const INTERRUPTIONS = [
  { by: 'Escape', interrupt: async () => void (await pressEscape()) },
  { by: 'a pointer cancel', interrupt: async () => cancelPointer() },
]

describe.each(INTERRUPTIONS)('a click that $by ends', ({ interrupt }) => {
  it.each([
    { pressed: 'a member of a group', keys: GROUP, options: {} },
    { pressed: 'the only selected element with Shift', keys: THE_CHAIR, options: SHIFT },
  ])('changes nothing on $pressed', async ({ keys, options }) => {
    const plan = mountDragPlan('furniture')
    select(plan, keys)

    plan.pressDown(CHAIR_CENTER, options)
    await interrupt()
    plan.release(CHAIR_CENTER, options)

    expect(selectedIds(plan)).toEqual(keys)
    expect(plan.dispatchedTypes()).toEqual([])
  })
})
