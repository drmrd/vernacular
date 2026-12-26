import { act, cleanup, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createChimney, type FurnitureInstance } from '../../core'
import { mountPlanWithInspector, pieceAt, type Story } from './plan-press-entry-test-support'
import { announcementRegion, NEWER_CHANGE } from './plan-view-wall-test-support'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const FIRST_SPOT = { x: 2000, y: 2000 }
const NEXT_SPOT = { x: 5000, y: 2000 }
const EMPTY_SPOT = { x: 5000, y: 3500 }
const FIRST_ID = 'furniture:chair-a'
const NEXT_ID = 'furniture:chair-b'
const TWO_PIECES: Story = {
  furniture: [
    pieceAt('chair-a', 'Hall chair', FIRST_SPOT),
    pieceAt('chair-b', 'Side chair', NEXT_SPOT),
  ],
}

const nameOf = (piece: FurnitureInstance) => piece.name

/** Sends a key to the focused element, then lets the task end that decides who answers Escape. */
async function pressInFocus(key: string): Promise<void> {
  await act(async () => {
    fireEvent.keyDown(document.activeElement ?? document.body, { key })
    await new Promise((resolve) => setTimeout(resolve, 0))
  })
}

describe('a name typed for a selected piece, then a press on another piece', () => {
  it('selects the pressed piece, and undo gives back the name and keeps that selection', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.select(FIRST_ID)
    await plan.retype('Name', 'Reading chair')

    plan.pressAt(NEXT_SPOT)
    expect(plan.pieces().map(nameOf)).toEqual(['Reading chair', 'Side chair'])
    expect(plan.selectedIds()).toEqual([NEXT_ID])
    plan.undo()

    expect(plan.pieces().map(nameOf)).toEqual(['Hall chair', 'Side chair'])
    expect(plan.selectedIds()).toEqual([NEXT_ID])
    expect(plan.field('Name')).toHaveValue('Side chair')
  })

  it('undoes the drag of the piece before the name typed for it', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.select(FIRST_ID)
    await plan.retype('Name', 'Reading chair')

    plan.dragFromTo(FIRST_SPOT, { x: 2000, y: 4000 })
    expect(plan.pieces()[0]!.position.y).toBeCloseTo(4000)
    plan.undo()
    expect(plan.pieces()[0]).toMatchObject({ name: 'Reading chair', position: FIRST_SPOT })
    plan.undo()

    expect(plan.pieces()[0]).toMatchObject({ name: 'Hall chair', position: FIRST_SPOT })
  })
})

describe('a width typed in a live field of a chimney, then a press on a piece', () => {
  it('finishes the edit as one step before the press selects the piece', async () => {
    const chimney = createChimney({
      id: 'stack',
      position: { x: 2000, y: 5000 },
      width: 800,
      depth: 600,
      rotation: 0,
      baseFloorId: 'ground',
      heightAboveRoof: 1000,
    })
    const plan = mountPlanWithInspector({ ...TWO_PIECES, chimneys: [chimney] })
    plan.select('chimney:stack')
    const committedWidth = () => plan.session.getCommittedProject().chimneys?.[0]?.width
    await plan.retype('Width', '0.9')

    plan.pressAt(NEXT_SPOT)

    expect(committedWidth()).toBe(900)
    expect(plan.selectedIds()).toEqual([NEXT_ID])
    plan.undo()
    expect(committedWidth()).toBe(800)
    expect(plan.session.canUndo()).toBe(false)
  })
})

describe('a wall run with a ceiling height typed between two of its corners', () => {
  it('takes back the wall that came after the height, then says why it takes no more', async () => {
    const plan = mountPlanWithInspector()
    plan.changeTool('draw-wall')
    plan.pressAt({ x: 1000, y: 5000 })
    plan.pressAt({ x: 3000, y: 5000 })
    await plan.retype('Ceiling height', '3.1')
    plan.pressAt({ x: 5000, y: 5000 })
    expect(plan.walls()).toHaveLength(3)
    const ceilingHeight = () => plan.session.getCommittedProject().floors[0]!.defaultCeilingHeight

    await pressInFocus('Backspace')
    expect(plan.walls()).toHaveLength(2)
    expect(ceilingHeight()).toBe(3100)
    await pressInFocus('Backspace')
    expect(plan.walls()).toHaveLength(2)
    expect(ceilingHeight()).toBe(3100)
    expect(announcementRegion()).toHaveTextContent(NEWER_CHANGE)

    plan.undo()
    expect(plan.walls()).toHaveLength(3)
  })
})

describe('Escape in a field of the inspector', () => {
  it('restores the stored name and keeps the selection, and the next one outside clears it', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.select(FIRST_ID)
    await plan.retype('Name', 'Reading chair')

    await pressInFocus('Escape')
    expect(plan.field('Name')).toHaveValue('Hall chair')
    expect(plan.selectedIds()).toEqual([FIRST_ID])
    act(() => plan.field('Name').blur())
    await pressInFocus('Escape')

    expect(plan.selectedIds()).toEqual([])
    expect(plan.pieces().map(nameOf)).toEqual(['Hall chair', 'Side chair'])
  })

  it('leaves the armed tool as it is, so the next press still places a piece', async () => {
    const plan = mountPlanWithInspector()
    plan.armChair()
    plan.pressAt(FIRST_SPOT)
    const [asPlaced] = plan.pieces().map(nameOf)
    await plan.retype('Name', 'Reading chair')

    await pressInFocus('Escape')
    expect(plan.field('Name')).toHaveValue(asPlaced)
    plan.pressAt(EMPTY_SPOT)

    expect(plan.pieces().map(nameOf)).toEqual([asPlaced, asPlaced])
  })

  it('leaves a wall run in progress, so the next press adds a wall to it', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.changeTool('draw-wall')
    plan.pressAt({ x: 1000, y: 5000 })
    plan.select(FIRST_ID)
    const before = plan.walls().length
    await plan.retype('Name', 'Reading chair')

    await pressInFocus('Escape')
    expect(plan.field('Name')).toHaveValue('Hall chair')
    plan.pressAt({ x: 3000, y: 5000 })

    expect(plan.walls()).toHaveLength(before + 1)
  })
})

describe('a press with the secondary button while an entry is typed', () => {
  it('applies the entry and selects nothing else', async () => {
    const plan = mountPlanWithInspector(TWO_PIECES)
    plan.select(FIRST_ID)
    await plan.retype('Name', 'Reading chair')

    plan.pressAt(NEXT_SPOT, { button: 2 })

    expect(plan.pieces().map(nameOf)).toEqual(['Reading chair', 'Side chair'])
    expect(plan.selectedIds()).toEqual([FIRST_ID])
    expect(screen.getByLabelText('Name')).toHaveValue('Reading chair')
  })
})
