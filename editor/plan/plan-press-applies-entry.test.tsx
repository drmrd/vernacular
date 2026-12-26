import { act, cleanup, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createOpening,
  OPENING_NODE_PREFIX,
  removeOpening,
  type FurnitureInstance,
  type Opening,
} from '../../core'
import {
  GROUND,
  mountPlanWithInspector,
  pieceAt,
  WALL_ID,
  type Story,
} from './plan-press-entry-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const FIRST_SPOT = { x: 2000, y: 2000 }
const NEXT_SPOT = { x: 5000, y: 2000 }
const TWO_PIECES: Story = {
  furniture: [
    pieceAt('chair-a', 'Hall chair', FIRST_SPOT),
    pieceAt('chair-b', 'Side chair', NEXT_SPOT),
  ],
}

const WINDOW_ID = 'window-a'

function windowAt(position: number): Opening {
  return createOpening({
    id: WINDOW_ID,
    type: 'double-hung-window',
    hostWallId: WALL_ID,
    position,
    width: 900,
  })
}

function placedChair() {
  const plan = mountPlanWithInspector()
  plan.armChair()
  plan.pressAt(FIRST_SPOT)
  return plan
}

const nameOf = (piece: FurnitureInstance) => piece.name
const widthOf = (piece: FurnitureInstance) => piece.footprint.width

describe('an entry typed for a piece, then a press that places the next one', () => {
  it.each<{
    label: string
    text: string
    stored: unknown
    read: (piece: FurnitureInstance) => unknown
  }>([
    { label: 'Name', text: 'Reading chair', stored: 'Reading chair', read: nameOf },
    { label: 'Width', text: '0.9', stored: 900, read: widthOf },
    { label: 'Angle (deg)', text: '45', stored: 45, read: (piece) => piece.rotation },
  ])('stores the $label on the piece it was typed for', async ({ label, text, stored, read }) => {
    const plan = placedChair()
    const [asPlaced] = plan.pieces().map(read)

    await plan.retype(label, text)
    plan.pressAt(NEXT_SPOT)

    expect(plan.pieces().map(read)).toEqual([stored, asPlaced])
  })

  it('takes the undo step of the entry before the step of the press', async () => {
    const plan = placedChair()
    const [asPlaced] = plan.pieces().map(nameOf)
    await plan.retype('Name', 'Reading chair')
    plan.pressAt(NEXT_SPOT)

    plan.undo()
    expect(plan.pieces().map(nameOf)).toEqual(['Reading chair'])
    plan.undo()

    expect(plan.pieces().map(nameOf)).toEqual([asPlaced])
  })

  it('stores nothing that Escape has dropped', async () => {
    const plan = placedChair()
    const [asPlaced] = plan.pieces().map(nameOf)

    await plan.retype('Name', 'Reading chair')
    await plan.user.keyboard('{Escape}')
    plan.pressAt(NEXT_SPOT)

    expect(plan.pieces().map(nameOf)).toEqual([asPlaced, asPlaced])
  })

  it('still places the next piece when the typed width is refused', async () => {
    const plan = placedChair()

    await plan.retype('Width', '0')
    plan.pressAt(NEXT_SPOT)

    expect(plan.pieces().map(widthOf)).toEqual([600, 600])
  })
})

describe('an entry typed for a window, then a press that places the next one', () => {
  it('stores the width on the window it was typed for', async () => {
    const plan = mountPlanWithInspector()
    plan.armWindow()
    plan.pressAt({ x: 2000, y: 0 })
    const asPlaced = plan.openings()[0]!.width

    await plan.retype('Width', '1.4')
    plan.pressAt({ x: 5000, y: 0 })

    expect(plan.openings().map((opening) => opening.width)).toEqual([1400, asPlaced])
  })
})

describe('an entry typed for a selected piece, then a press under the Select tool', () => {
  it('stores the name on that piece and selects the piece that was pressed', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.select('furniture:chair-a')

    await plan.retype('Name', 'Reading chair')
    plan.pressAt(NEXT_SPOT)

    expect(plan.pieces().map(nameOf)).toEqual(['Reading chair', 'Side chair'])
    expect(plan.field('Name')).toHaveValue('Side chair')
  })

  it('drags the piece with its new width when the press begins a drag of it', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.select('furniture:chair-a')
    const moved = { x: FIRST_SPOT.x, y: 4000 }

    await plan.retype('Width', '0.9')
    plan.dragFromTo(FIRST_SPOT, moved)

    const [dragged] = plan.pieces()
    expect(dragged!.footprint.width).toBe(900)
    expect(dragged!.position.x).toBeCloseTo(moved.x)
    expect(dragged!.position.y).toBeCloseTo(moved.y)
  })
})

/** The two ends of an opening along the wall of the plan, in whole millimeters. */
function jambsOf({ position, width }: Opening): [number, number] {
  return [Math.round(position - width / 2), Math.round(position + width / 2)]
}

describe('a width typed for a selected window, then a drag of one of its jambs', () => {
  // The press is on the jamb where the 900 mm window is still drawn; the typed width is 1500 mm.
  it.each([
    { drag: 'the right jamb', center: 4000, from: 4450, to: 5200, ends: [3250, 5200] },
    { drag: 'the left jamb', center: 4000, from: 3550, to: 2800, ends: [2800, 4750] },
    {
      drag: 'the far jamb of a window that the new width holds at the wall end',
      center: 600,
      from: 1050,
      to: 2000,
      ends: [0, 2000],
    },
  ])(
    'leaves the other side where the typed width put it for $drag',
    async ({ center, from, to, ends }) => {
      const plan = mountPlanWithInspector({ openings: [windowAt(center)] })
      plan.select(`${OPENING_NODE_PREFIX}${WINDOW_ID}`)

      await plan.retype('Width', '1.5')
      plan.dragFromTo({ x: from, y: 0 }, { x: to, y: 0 })

      expect(jambsOf(plan.openings()[0]!)).toEqual(ends)
      plan.undo()
      expect(plan.openings()[0]!.width).toBe(1500)
      plan.undo()
      expect(plan.openings()[0]).toMatchObject({ width: 900, position: center })
    },
  )

  it('takes nothing when the opening under the press is gone from the project', async () => {
    const plan = mountPlanWithInspector({ openings: [windowAt(4000)] })
    plan.select(`${OPENING_NODE_PREFIX}${WINDOW_ID}`)
    await plan.user.click(plan.field('Width'))
    // Whatever ends with the focus of the field takes the window away before the jamb is taken.
    plan.field('Width').addEventListener('blur', () => {
      plan.session.dispatch(removeOpening(GROUND, WINDOW_ID))
    })

    plan.dragFromTo({ x: 4450, y: 0 }, { x: 5200, y: 0 })

    expect(plan.openings()).toEqual([])
    plan.undo()
    expect(plan.openings()[0]).toMatchObject({ width: 900, position: 4000 })
  })
})

describe('a jamb drag of a window stored past an end of its wall', () => {
  it.each([
    { end: 'start', center: 100, from: 900, to: 2000, ends: [0, 2000] },
    { end: 'far', center: 7900, from: 7100, to: 6000, ends: [6000, 8000] },
  ])(
    'keeps the other side at the wall $end, where the window is drawn',
    ({ center, from, to, ends }) => {
      const plan = mountPlanWithInspector({ openings: [windowAt(center)] })
      plan.select(`${OPENING_NODE_PREFIX}${WINDOW_ID}`)

      plan.dragFromTo({ x: from, y: 0 }, { x: to, y: 0 })

      expect(jambsOf(plan.openings()[0]!)).toEqual(ends)
    },
  )
})

describe('a press on the plan while the focus is on a button', () => {
  it('leaves the focus there', () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    const button = screen.getByRole('button', { name: 'Elsewhere' })
    act(() => button.focus())

    plan.pressAt(FIRST_SPOT)

    expect(button).toHaveFocus()
  })
})
