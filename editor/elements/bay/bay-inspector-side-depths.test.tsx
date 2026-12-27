import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import type { EditorSession } from '../../../bridge'
import {
  enter,
  lockButton,
  pressLock,
  renderBayInspector,
  resetBayMeasureFace,
  statusText,
  storedBay,
  textOf,
} from './bay-inspector-test-support'

afterEach(cleanup)
afterEach(resetBayMeasureFace)

// The sample bay is 2400 wide and 600 deep with both sides at 45 degrees. It stands on the negative
// side of its wall, so its left side is the one nearer the end of the wall.
const LEFT = 'Left side depth'
const RIGHT = 'Right side depth'

function expectNoDepthFields(): void {
  expect(screen.queryByLabelText(LEFT)).toBeNull()
  expect(screen.queryByLabelText(RIGHT)).toBeNull()
}

function expectShownDepths(left: string, right: string): void {
  expect(textOf(LEFT)).toBe(left)
  expect(textOf(RIGHT)).toBe(right)
}

function expectStoredDepths(session: EditorSession, depth: number, endDepth: number): void {
  expect(storedBay(session)?.depth).toBeCloseTo(depth, 2)
  expect(storedBay(session)?.endDepth).toBeCloseTo(endDepth, 2)
}

function expectBelow(upper: string, lower: string): void {
  const position = screen
    .getByLabelText(upper)
    .compareDocumentPosition(screen.getByLabelText(lower))
  expect(position).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
}

/** The sample bay on the positive side of its wall, so its left side is the one nearer the start. */
async function renderReleasedPositiveBay(): Promise<EditorSession> {
  const { session } = renderBayInspector(southBay({ side: 'positive' }))
  await pressLock()
  return session
}

/** The sample bay, released, with 700 mm typed as the depth of its left side. */
async function renderBayWithADeeperLeftSide(): Promise<EditorSession> {
  const { session } = renderBayInspector()
  await pressLock()
  await enter(LEFT, '0.7')
  return session
}

describe('the side depth fields of a bay', () => {
  it('are absent from a canted bay while both sides are kept equal', () => {
    renderBayInspector()

    expectNoDepthFields()
  })

  it('are absent from a box bay, with the lock pressed or released', async () => {
    renderBayInspector(sampleBoxBay({ side: 'negative' }))
    expectNoDepthFields()

    await pressLock()

    expectNoDepthFields()
  })

  it('stand below the side angles of a released canted bay, both with its one depth', async () => {
    renderBayInspector()

    await pressLock()

    expectBelow('Right side angle', LEFT)
    expectBelow(LEFT, RIGHT)
    expectShownDepths('0.6', '0.6')
  })

  it.each([
    { side: 'negative' as const, left: '0.703', right: '0.597' },
    { side: 'positive' as const, left: '0.597', right: '0.703' },
  ])(
    'are named from inside the room for a bay with two depths on the $side side of its wall',
    ({ side, left, right }) => {
      renderBayInspector(southBay({ side, endDepth: 700 }))

      expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
      expectShownDepths(left, right)
    },
  )
})

describe('a depth typed for one side of a released canted bay', () => {
  it('sets the left side and keeps the right side, and the other sizes follow', async () => {
    const session = await renderBayWithADeeperLeftSide()

    expectStoredDepths(session, 602.62, 697.28)
    expectShownDepths('0.7', '0.6')
    expect(textOf('Depth')).toBe('0.7')
    expect(textOf('Left side')).toBe('0.99')
    expect(textOf('Right side')).toBe('0.849')
    expect(textOf('Front')).toBe('1.166')
    expect(textOf('Width')).toBe('2.462')
  })

  it('sets the right side and keeps the left side', async () => {
    const session = await renderBayWithADeeperLeftSide()

    await enter(RIGHT, '0.65')

    expectStoredDepths(session, 651.38, 698.59)
    expectShownDepths('0.7', '0.65')
  })

  it('is read at the inner face when that face is chosen', async () => {
    const { session } = renderBayInspector()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Inner face' }))
    await pressLock()

    await enter(LEFT, '0.7')

    expectStoredDepths(session, 597.07, 703.05)
    expectShownDepths('0.7', '0.6')
  })

  it('is marked at its own field when a rule refuses it', async () => {
    const { session } = renderBayInspector()
    await pressLock()

    await enter(LEFT, '0.1')

    const field = screen.getByLabelText(LEFT)
    expect(field).toHaveAccessibleDescription(BAY_MESSAGES.leftSideTooShallow)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(storedBay(session)).toEqual(southBay())
    expect(session.canUndo()).toBe(false)
  })
})

describe('a size typed for the left side of a released bay on the positive side', () => {
  it('sets the depth of the side nearer the start of the wall', async () => {
    const session = await renderReleasedPositiveBay()

    await enter(LEFT, '0.7')

    expectStoredDepths(session, 697.28, 602.62)
    expectShownDepths('0.7', '0.6')
  })

  it('sets the angle of the side nearer the start of the wall', async () => {
    const session = await renderReleasedPositiveBay()

    await enter('Left side angle', '60')

    expect(storedBay(session)).toMatchObject({ sideAngle: 60, endSideAngle: 45 })
    expect(storedBay(session)?.depth).toBeCloseTo(600, 2)
    expect(storedBay(session)).not.toHaveProperty('endDepth')
  })
})

describe('a side angle typed on a canted bay', () => {
  it('keeps both depths of a bay with two depths, at either side', async () => {
    const session = await renderBayWithADeeperLeftSide()

    await enter('Left side angle', '60')

    expect(storedBay(session)).toMatchObject({ sideAngle: 45, endSideAngle: 60 })
    expectStoredDepths(session, 602.08, 697.0)
    expectShownDepths('0.7', '0.6')

    await enter('Right side angle', '50')

    expect(storedBay(session)).toMatchObject({ sideAngle: 50, endSideAngle: 60 })
    expectStoredDepths(session, 602.19, 697.19)
    expectShownDepths('0.7', '0.6')
  })

  it('keeps both depth readings of the inner face when that face is chosen', async () => {
    const { session } = renderBayInspector(southBay({ endDepth: 700 }))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Inner face' }))

    await enter('Left side angle', '60')

    expect(storedBay(session)).toMatchObject({ sideAngle: 45, endSideAngle: 60 })
    expectStoredDepths(session, 600.58, 700.28)
  })

  it('gives both sides the angle while they are kept equal', async () => {
    const { session } = renderBayInspector()

    await enter('Left side angle', '60')

    expect(storedBay(session)?.sideAngle).toBe(60)
    expect(storedBay(session)?.depth).toBeCloseTo(600, 2)
    expect(storedBay(session)).not.toHaveProperty('endSideAngle')
    expect(storedBay(session)).not.toHaveProperty('endDepth')
  })
})

describe('the lock pressed on a canted bay with two depths', () => {
  it('gives the right side the depth of the left, hides the depth fields, and says so', async () => {
    const session = await renderBayWithADeeperLeftSide()

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(storedBay(session)?.depth).toBeCloseTo(700, 2)
    expectNoDepthFields()
    expect(statusText()).toBe('Right side set to 0.99 m to match the left side.')
  })
})
