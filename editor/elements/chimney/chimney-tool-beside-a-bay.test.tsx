import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addBay, type Point } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { mountStory, stackOf, STACK_ID } from '../../plan/selection-turn-test-support'
import {
  GROUND_FLOOR_ID,
  liveRegionText,
  mountArmed,
  moveCandidateTo,
  press,
  roundedPosition,
  stackAround,
  stackTurnedAt,
} from './chimney-tool-test-support'

const HALF_THICKNESS_MM = 100
const HALF_STACK_MM = 305
const EIGHTH_TURN = Math.PI / 4
const WEST_FACET_TURN = 3 * EIGHTH_TURN

const IN_THE_OPENING: Point = { x: 4000, y: 150 }
const FLUSH_ON_SOUTH: Point = { x: 4000, y: 405 }
const INSIDE_THE_BAY: Point = { x: 4000, y: -200 }

/** The canted bay, 2400 wide and 600 deep, in the middle of the south wall of the story. */
const BAY = addBay(GROUND_FLOOR_ID, southBay({ hostWallId: 'wall-0' }))

/** `mm` into the bay from the middle of the centerline of its west facet. */
function fromWestFacet(mm: number): Point {
  return { x: 3100 + mm * Math.SQRT1_2, y: -300 + mm * Math.SQRT1_2 }
}

const BESIDE_WEST_FACET = fromWestFacet(HALF_THICKNESS_MM + 50)
const FLUSH_ON_WEST_FACET = fromWestFacet(HALF_THICKNESS_MM + HALF_STACK_MM)

describe('the Chimney tool beside a bay', () => {
  it('snaps to the walls with the bay, when a bay is added and undone while it is armed', async () => {
    const { session, moveTo, ghostCorners } = await mountArmed()
    moveTo(IN_THE_OPENING)
    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))

    act(() => void session.dispatch(BAY))
    moveTo(IN_THE_OPENING)
    expect(ghostCorners()).toEqual(stackAround(IN_THE_OPENING))
    moveTo(BESIDE_WEST_FACET)
    expect(ghostCorners()).toEqual(stackTurnedAt(FLUSH_ON_WEST_FACET, WEST_FACET_TURN))

    act(() => void session.undo())
    moveTo(IN_THE_OPENING)
    expect(ghostCorners()).toEqual(stackAround(FLUSH_ON_SOUTH))
  })

  it('sets a pressed stack flush on a slanted facet, turned with it', async () => {
    const { session, pressAt, chimneys } = await mountArmed()
    act(() => void session.dispatch(BAY))

    pressAt(BESIDE_WEST_FACET)

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(
      roundedPosition({ position: FLUSH_ON_WEST_FACET }),
    )
    expect(chimneys()[0]!.rotation).toBeCloseTo(WEST_FACET_TURN, 9)
  })
})

describe('R with the Chimney tool inside a bay', () => {
  it('turns the ghost to the next stop of the room with the bay, square to a facet', async () => {
    const { session, moveTo, ghostCorners } = await mountArmed()
    act(() => void session.dispatch(BAY))
    moveTo(INSIDE_THE_BAY)

    await press('r')

    expect(ghostCorners()).toEqual(stackTurnedAt(INSIDE_THE_BAY, EIGHTH_TURN))
    expect(liveRegionText()).toBe('Angle 45 degrees')
  })
})

describe('a key that is not for the Chimney tool inside a bay', () => {
  it.each([{ metaKey: true }, { ctrlKey: true }, { altKey: true }])(
    'leaves the ghost as it is on R with %o',
    async (modifier) => {
      const { session, moveTo, ghostCorners } = await mountArmed()
      act(() => void session.dispatch(BAY))
      moveTo(INSIDE_THE_BAY)

      await press('r', 1, modifier)

      expect(ghostCorners()).toEqual(stackAround(INSIDE_THE_BAY))
    },
  )

  it('leaves the ghost as it is on R typed in a text field', async () => {
    const { session, moveTo, ghostCorners } = await mountArmed()
    act(() => void session.dispatch(BAY))
    moveTo(INSIDE_THE_BAY)
    const field = document.body.appendChild(document.createElement('input'))
    act(() => field.focus())

    fireEvent.keyDown(field, { key: 'r' })

    expect(ghostCorners()).toEqual(stackAround(INSIDE_THE_BAY))
    field.remove()
  })
})

describe('Enter held down with the Chimney tool turned inside a bay', () => {
  it('places one stack, with the turn of the ghost', async () => {
    const { session, candidate, chimneys } = await mountArmed()
    act(() => void session.dispatch(BAY))
    await moveCandidateTo(candidate, INSIDE_THE_BAY)
    await press('r')

    await press('Enter')
    await press('Enter', 3, { repeat: true })

    expect(chimneys()).toHaveLength(1)
    expect(roundedPosition(chimneys()[0]!)).toEqual(INSIDE_THE_BAY)
    expect(chimneys()[0]!.rotation).toBeCloseTo(EIGHTH_TURN, 9)
  })
})

describe('R on a selected stack inside a bay', () => {
  it('turns it to the next stop of the room with the bay, square to a facet', async () => {
    const story = mountStory({ stacks: [stackOf(STACK_ID, INSIDE_THE_BAY, 0)] })
    act(() => void story.session.dispatch(BAY))
    story.select(STACK_ID)

    await press('r')

    expect(story.rotationOf(STACK_ID)).toBeCloseTo(EIGHTH_TURN, 9)
    expect(liveRegionText()).toBe('Angle 45 degrees')
  })
})
