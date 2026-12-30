import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { enter, lockButton, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const LEFT = 'Left side angle'
const RIGHT = 'Right side angle'

interface RefusedAngle {
  readonly entry: string
  readonly message: string
}

// The sample bay is 2400 wide and 600 deep. With the other side at 45 degrees, a side at 20 degrees
// leaves about 150 mm for its front.
const OUT_OF_RANGE: RefusedAngle = { entry: '95', message: BAY_MESSAGES.sideAngleOutOfRange }
const NO_ROOM_FOR_THE_FRONT: RefusedAngle = { entry: '20', message: BAY_MESSAGES.frontTooShort }

function expectRefusedAt(label: string, { entry, message }: RefusedAngle): void {
  const input = screen.getByLabelText(label)
  expect(input).toHaveAccessibleDescription(message)
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(input).toHaveValue(entry)
  // The sentence stands at the field only, and not at the bottom of the inspector too.
  expect(screen.getAllByText(message)).toHaveLength(1)
}

function expectNotRefusedAt(label: string): void {
  const input = screen.getByLabelText(label)
  expect(input).not.toHaveAccessibleDescription()
  expect(input).not.toHaveAttribute('aria-invalid', 'true')
}

/** The inspector of the sample bay with the lock of its two sides released. */
async function renderReleasedBay() {
  const { session } = renderBayInspector()
  await userEvent.setup().click(lockButton())
  return session
}

describe('a side angle of a bay that a rule refuses', () => {
  it('is marked at its own field, with the sentence of the rule, and the other side is not', async () => {
    const session = await renderReleasedBay()

    await enter(RIGHT, NO_ROOM_FOR_THE_FRONT.entry)

    expectRefusedAt(RIGHT, NO_ROOM_FOR_THE_FRONT)
    expectNotRefusedAt(LEFT)
    expect(storedBay(session)).toEqual(southBay())
    expect(session.canUndo()).toBe(false)
  })

  it('has its own sentence when the other side is refused as well', async () => {
    await renderReleasedBay()

    await enter(LEFT, OUT_OF_RANGE.entry)
    await enter(RIGHT, NO_ROOM_FOR_THE_FRONT.entry)

    expectRefusedAt(LEFT, OUT_OF_RANGE)
    expectRefusedAt(RIGHT, NO_ROOM_FOR_THE_FRONT)
  })

  it('is marked while both sides are kept equal, at the left side only', async () => {
    renderBayInspector()

    await enter(LEFT, OUT_OF_RANGE.entry)

    expectRefusedAt(LEFT, OUT_OF_RANGE)
    expect(screen.getByLabelText(RIGHT)).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('loses the mark at an accepted angle, and at an undo that changes the angle', async () => {
    const session = await renderReleasedBay()
    await enter(LEFT, OUT_OF_RANGE.entry)
    await enter(LEFT, '60')
    expectNotRefusedAt(LEFT)

    await enter(LEFT, OUT_OF_RANGE.entry)
    expectRefusedAt(LEFT, OUT_OF_RANGE)
    act(() => session.undo())

    expectNotRefusedAt(LEFT)
    expect(screen.getByLabelText(LEFT)).toHaveValue('45')
  })
})

describe('a refused side angle of a shallow bay with two depths', () => {
  it.each([
    { side: 'right', label: RIGHT, entry: '95' },
    { side: 'left', label: LEFT, entry: '10' },
  ])(
    'is told as an angle and not as a depth, typed at the $side side',
    async ({ label, entry }) => {
      const bay = southBay({ depth: 200, endDepth: 150 })
      const { session } = renderBayInspector(bay)

      await enter(label, entry)

      expectRefusedAt(label, { entry, message: BAY_MESSAGES.sideAngleOutOfRange })
      expect(storedBay(session)).toEqual(bay)
      expect(session.canUndo()).toBe(false)
    },
  )
})
