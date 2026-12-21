import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elementKey, PORCH_KIND_ID, type Point } from '../../../core'
import {
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
  toolIsChecked,
} from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  armPorchTool,
  FRONT_FACE_MM,
  mountPorchTool,
  porchCorners,
} from './porch-tool-test-support'

// The invented story has outer faces at x = -100 and y = -100, so a rectangle pressed from (-2000,
// -2000) to (4000, 3000) covers the front-west corner of the house. Neither press is near a face.
const WEST_FACE_MM = FRONT_FACE_MM
const FIRST: Point = { x: -2000, y: -2000 }
const SECOND: Point = { x: 4000, y: 3000 }
const ROOM_FIRST: Point = { x: 2000, y: 1000 }
const ROOM_SECOND: Point = { x: 7000, y: 3000 }
const FRONT_EAST_ON_FACE: Point = { x: 1000, y: FRONT_FACE_MM }

const WRAPPED_CORNER_OF_THE_HOUSE: Point[] = [
  { x: -2000, y: -2000 },
  { x: SECOND.x, y: -2000 },
  { x: SECOND.x, y: FRONT_FACE_MM },
  { x: WEST_FACE_MM, y: FRONT_FACE_MM },
  { x: WEST_FACE_MM, y: SECOND.y },
  { x: -2000, y: SECOND.y },
]

async function mountArmed() {
  const mounted = mountPorchTool()
  await armPorchTool()
  return mounted
}

describe('a rectangle with the Porch tool that crosses a corner of the house', () => {
  it('is shown as the porch that would be built, with the part inside the house cut away', async () => {
    const { pressAt, moveTo, outlineCorners } = await mountArmed()
    pressAt(FIRST)

    moveTo(SECOND)

    expect(inMillimeters(outlineCorners() ?? [])).toEqual(
      inMillimeters(WRAPPED_CORNER_OF_THE_HOUSE),
    )
  })

  it('is placed as one porch with six corners that runs along both walls', async () => {
    const { pressAt, porches, dispatched } = await mountArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch'])
    expect(porches()).toHaveLength(1)
    expect(inMillimeters(porchCorners(porches()[0]!))).toEqual(
      inMillimeters(WRAPPED_CORNER_OF_THE_HOUSE),
    )
    expect(porches()[0]!.outline).toHaveLength(WRAPPED_CORNER_OF_THE_HOUSE.length)
  })

  it('leaves the new porch selected and announces it', async () => {
    const { pressAt, porches, selection } = await mountArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    const key = elementKey({ kind: PORCH_KIND_ID, id: porches()[0]!.id })
    expect([...selection.getSelectedIds()]).toEqual([key])
    expect(liveRegionText()).toBe('Porch placed')
  })

  it('keeps the Porch tool armed, so the next rectangle draws another porch', async () => {
    const { pressAt, porches } = await mountArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    expect(toolIsChecked('Porch')).toBe(true)
    pressAt(FRONT_EAST_ON_FACE)
    pressAt({ x: 7000, y: -2500 })
    expect(porches()).toHaveLength(2)
  })

  it('is one undo step', async () => {
    const { pressAt, porches, session } = await mountArmed()
    pressAt(FIRST)
    pressAt(SECOND)

    session.undo()

    expect(porches()).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('is placed the same way from the keyboard, with the candidate and Enter', async () => {
    const { porches, dispatched } = await mountArmed()

    await nudgeCandidateBy(FIRST.x, FIRST.y)
    await press('Enter')
    await nudgeCandidateBy(SECOND.x - FIRST.x, SECOND.y - FIRST.y)
    await press('Enter')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch'])
    expect(inMillimeters(porchCorners(porches()[0]!))).toEqual(
      inMillimeters(WRAPPED_CORNER_OF_THE_HOUSE),
    )
    expect(liveRegionText()).toBe('Porch placed')
  })

  it('gives the placed porch one proxy named by its number, marked selected', async () => {
    const { pressAt } = await mountArmed()

    pressAt(FIRST)
    pressAt(SECOND)

    expect(screen.getAllByRole('option', { name: 'Porch 1' })).toHaveLength(1)
    expect(screen.getByRole('option', { name: 'Porch 1' })).toHaveAttribute('aria-selected', 'true')
  })
})

describe('a rectangle with the Porch tool that lies wholly inside the house', () => {
  it('still adds nothing and says a porch cannot stand inside the house', async () => {
    const { pressAt, porches, dispatched } = await mountArmed()

    pressAt(ROOM_FIRST)
    pressAt(ROOM_SECOND)

    expect(planNotice()).toBe('A porch cannot stand inside the house')
    expect(porches()).toEqual([])
    expect(dispatched()).toEqual([])
  })
})
