import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES, type Bay } from '../../../core'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import type { EditorSession } from '../../../bridge'
import {
  enter,
  lockButton,
  renderBayInspector,
  resetBayMeasureFace,
  storedBay,
  textOf,
  statusText,
  pressLock,
} from './bay-inspector-test-support'

afterEach(cleanup)
afterEach(resetBayMeasureFace)

// The sample box bay is 1800 wide and 450 deep with walls 150 mm thick, on the negative side of its
// wall, so its left side is the one nearer the end of the wall.
const box = (overrides: Partial<Bay> = {}): Bay => sampleBoxBay({ side: 'negative', ...overrides })
const skewedBox = (): Bay => box({ depth: 600, endDepth: 625 })

async function chooseType(name: string): Promise<void> {
  await userEvent.setup().selectOptions(screen.getByLabelText('Type'), name)
}

function expectStoredDepths(session: EditorSession, depth: number, endDepth: number): void {
  expect(storedBay(session)?.depth).toBeCloseTo(depth, 2)
  expect(storedBay(session)?.endDepth).toBeCloseTo(endDepth, 2)
}

describe('the two sides of a box bay that are kept equal', () => {
  it('shows both side lengths, the right one read-only, with the lock pressed and no other side field', () => {
    renderBayInspector(box())

    expect(textOf('Left side')).toBe('0.45')
    expect(textOf('Right side')).toBe('0.45')
    expect(screen.getByLabelText('Right side')).toHaveAttribute('readonly')
    expect(screen.getByLabelText('Right side')).toHaveAccessibleDescription(
      'Follows the left side while both sides are kept equal',
    )
    expect(screen.getByLabelText('Left side')).not.toHaveAttribute('readonly')
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByLabelText(/side angle/)).toBeNull()
    expect(screen.queryByLabelText(/side depth/)).toBeNull()
  })

  it('gives both sides the length typed as the left side', async () => {
    const { session } = renderBayInspector(box())

    await enter('Left side', '0.5')

    expect(storedBay(session)?.depth).toBeCloseTo(500, 2)
    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(textOf('Right side')).toBe('0.5')
    expect(textOf('Depth')).toBe('0.5')
  })
})

describe('the two sides of a box bay whose lock is released', () => {
  it('sets one side from its own field, and Depth then moves both', async () => {
    const { session } = renderBayInspector(box())
    await pressLock()

    await enter('Right side', '0.475')

    expectStoredDepths(session, 474.03, 450.96)
    expect(textOf('Left side')).toBe('0.45')
    expect(textOf('Right side')).toBe('0.475')
    expect(textOf('Depth')).toBe('0.475')
    expect(textOf('Front')).toBe('1.95')

    await enter('Left side', '0.5')
    expectStoredDepths(session, 475.96, 499.03)

    await enter('Depth', '0.6')
    expectStoredDepths(session, 575.96, 599.03)
  })

  it.each<{ stores: string; bay: Bay }>([
    { stores: 'a second depth', bay: skewedBox() },
    { stores: 'a second angle', bay: box({ endSideAngle: 60 }) },
  ])('shows the lock off for a box bay that stores $stores', ({ bay }) => {
    renderBayInspector(bay)

    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByLabelText('Right side')).not.toHaveAttribute('readonly')
  })

  it('drops a second angle from a box bay at a press of the lock and says nothing', async () => {
    const { session } = renderBayInspector(box({ endSideAngle: 60 }))

    await pressLock()

    expect(storedBay(session)).toEqual(box())
    expect(statusText()).toBe('')
  })

  it('shows each depth of a skewed box at its own side, and the greater one as Depth', () => {
    renderBayInspector(skewedBox())

    expect(textOf('Left side')).toBe('0.626')
    expect(textOf('Right side')).toBe('0.599')
    expect(textOf('Depth')).toBe('0.626')
  })

  it('marks a right side that skews the front too far at its own field', async () => {
    const bay = box({ depth: 600 })
    const { session } = renderBayInspector(bay)
    await pressLock()

    await enter('Right side', '1.8')

    const field = screen.getByLabelText('Right side')
    expect(field).toHaveAccessibleDescription(BAY_MESSAGES.frontTooSkewed)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(storedBay(session)).toEqual(bay)
  })
})

describe('a depth typed for a box bay whose shallower side cannot take it', () => {
  it('is refused at its field with the name of that side', async () => {
    const bay = box({ endDepth: 650 })
    const { session } = renderBayInspector(bay)

    await enter('Depth', '0.3')

    expect(screen.getByLabelText('Depth')).toHaveAccessibleDescription(
      'The right side of the bay must be at least 150 mm deep',
    )
    expect(storedBay(session)).toEqual(bay)
  })
})

describe('the lock of a box bay when it is pressed for unequal sides', () => {
  it('gives the right side the depth of the left in one undo step, and says so', async () => {
    const { session } = renderBayInspector(skewedBox())

    await pressLock()

    expect(storedBay(session)?.depth).toBeCloseTo(626.05, 2)
    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(statusText()).toBe('Right side set to 0.626 m to match the left side.')
    act(() => session.undo())
    expect(storedBay(session)).toEqual(skewedBox())
    expect(session.canUndo()).toBe(false)
  })

  it('says so when the sides differ by only 2 mm', async () => {
    const { session } = renderBayInspector(box({ endDepth: 452 }))

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(statusText()).toBe('Right side set to 0.452 m to match the left side.')
  })

  it('reads both sides at the inner face when that face is chosen', async () => {
    const { session } = renderBayInspector(skewedBox())
    await userEvent.setup().click(screen.getByRole('button', { name: 'Inner face' }))
    expect(textOf('Left side')).toBe('0.624')
    expect(textOf('Right side')).toBe('0.601')

    await pressLock()

    expect(storedBay(session)?.depth).toBeCloseTo(623.95, 2)
  })
})

describe('the lock of a box bay when it is pressed for sides that read the same', () => {
  it('drops a second depth equal to the first and says nothing', async () => {
    const { session } = renderBayInspector(box({ endDepth: 450 }))

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(statusText()).toBe('')
  })

  it('says nothing when the two solved depths differ only by the noise of the solve', async () => {
    const { session } = renderBayInspector(box())
    await pressLock()
    await enter('Right side', '0.475')
    await enter('Right side', '0.45')
    expect(textOf('Left side')).toBe('0.45')
    expect(textOf('Right side')).toBe('0.45')
    // Without a difference in the last digits this case would not differ from the one above.
    expect(storedBay(session)?.endDepth).not.toBe(storedBay(session)?.depth)

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(statusText()).toBe('')
  })

  it('says nothing when the two solved side angles differ only by the noise of the solve', async () => {
    const { session } = renderBayInspector(box())
    await pressLock()
    await enter('Right side', '0.6')
    await enter('Right side', '0.45')
    await chooseType('Canted bay')
    await enter('Right side', '0.5')
    await enter('Left side', '0.5')
    expect(textOf('Left side angle')).toBe('64.16')
    expect(textOf('Right side angle')).toBe('64.16')
    const solved = storedBay(session)
    expect(solved?.endSideAngle).toBeCloseTo(solved?.sideAngle as number, 6)
    // Without a difference in the last digits the two angles would compare as equal.
    expect(solved?.endSideAngle).not.toBe(solved?.sideAngle)

    await pressLock()

    expect(storedBay(session)).not.toHaveProperty('endSideAngle')
    expect(storedBay(session)).not.toHaveProperty('endDepth')
    expect(statusText()).toBe('')
  })
})

describe('the released lock of a box bay whose type is changed', () => {
  it('stays off when the bay becomes a canted bay', async () => {
    renderBayInspector(box())
    await pressLock()

    await chooseType('Canted bay')

    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
  })

  it('is pressed again after the bay was a bow window for a while', async () => {
    renderBayInspector(box())
    await pressLock()

    await chooseType('Bow window')
    await chooseType('Box bay')

    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
  })
})
