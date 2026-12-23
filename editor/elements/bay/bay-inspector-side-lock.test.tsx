import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BAY_MESSAGES, type Bay } from '../../../core'
import { southBay } from '../../../core/bay/bay-house-test-support'
import {
  enter,
  lockButton,
  renderBayInspector,
  resetBayMeasureFace,
  storedBay,
} from './bay-inspector-test-support'

afterEach(cleanup)

const HINT = 'Follows the left side while both sides are kept equal'
const CAPTION = 'Left and right are as seen from inside the room, facing the bay.'
const LEFT_FIELDS = ['Left side', 'Left side angle']
const RIGHT_FIELDS = ['Right side', 'Right side angle']

async function pressLock(): Promise<void> {
  await userEvent.setup().click(lockButton())
}

function expectEditableWithNoHint(label: string): void {
  const field = screen.getByLabelText(label)
  expect(field, label).not.toHaveAttribute('readonly')
  expect(field, label).not.toHaveAccessibleDescription(HINT)
}

describe('the lock of the two sides of a canted bay', () => {
  it.each<{ given: string; bay: Bay; pressed: string }>([
    { given: 'one stored angle', bay: southBay(), pressed: 'true' },
    { given: 'two stored angles', bay: southBay({ endSideAngle: 60 }), pressed: 'false' },
  ])('is a toggle button with aria-pressed $pressed for a bay with $given', (shown) => {
    renderBayInspector(shown.bay)

    expect(lockButton()).toHaveAttribute('aria-pressed', shown.pressed)
  })

  it('says from where left and right are seen, above the side fields', () => {
    renderBayInspector()

    const caption = screen.getByText(CAPTION)

    const left = screen.getByLabelText('Left side')
    expect(caption.compareDocumentPosition(left) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('shows the right side and its angle read-only, with the values of the left side and the reason', () => {
    renderBayInspector(southBay({ sideAngle: 60 }))

    RIGHT_FIELDS.forEach((label) => {
      const field = screen.getByLabelText(label)
      expect(field, label).toHaveAttribute('readonly')
      expect(field, label).not.toBeDisabled()
      expect(field, label).toHaveAccessibleDescription(HINT)
    })
    expect(screen.getByLabelText('Right side')).toHaveValue('0.693')
    expect(screen.getByLabelText('Right side angle')).toHaveValue('60')
    LEFT_FIELDS.forEach(expectEditableWithNoHint)
  })

  it('shows all four side fields editable, with no hint, for a bay with two stored angles', () => {
    renderBayInspector(southBay({ endSideAngle: 60 }))
    ;[...LEFT_FIELDS, ...RIGHT_FIELDS].forEach(expectEditableWithNoHint)
  })

  it('makes the right side and its angle editable, with no hint, when it is released', async () => {
    renderBayInspector()

    await pressLock()

    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
    ;[...LEFT_FIELDS, ...RIGHT_FIELDS].forEach(expectEditableWithNoHint)
  })

  it('stores nothing that is typed into a read-only right side or angle', async () => {
    const user = userEvent.setup()
    const { session } = renderBayInspector()

    await user.type(screen.getByLabelText('Right side'), '9{Enter}')
    await user.type(screen.getByLabelText('Right side angle'), '9{Enter}')

    expect(screen.getByLabelText('Right side')).toHaveValue('0.849')
    expect(screen.getByLabelText('Right side angle')).toHaveValue('45')
    expect(storedBay(session)).toEqual(southBay())
    expect(session.canUndo()).toBe(false)
  })

  it('leaves the read-only right side and angle open to focus, the side next after the button', async () => {
    const user = userEvent.setup()
    renderBayInspector()

    lockButton().focus()
    await user.tab()
    expect(screen.getByLabelText('Right side')).toHaveFocus()

    await user.click(screen.getByLabelText('Right side angle'))
    expect(screen.getByLabelText('Right side angle')).toHaveFocus()
  })

  it('is released with Space and pressed again with Enter, and keeps the focus', async () => {
    const user = userEvent.setup()
    renderBayInspector()
    lockButton().focus()

    await user.keyboard(' ')
    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
    expect(lockButton()).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(lockButton()).toHaveFocus()
  })

  it('keeps the focus after a press that changes the right side', async () => {
    const { session } = renderBayInspector(southBay({ endSideAngle: 60 }))
    lockButton().focus()

    await userEvent.setup().keyboard('{Enter}')

    expect(storedBay(session)).toEqual(southBay({ sideAngle: 60 }))
    expect(lockButton()).toHaveFocus()
  })

  // The left side of a bay on the negative side of its wall is the one at the end of the wall, and
  // on the positive side it is the one at the start.
  it.each([
    { side: 'negative', left: 60, bay: southBay({ endSideAngle: 60 }), locked: { sideAngle: 60 } },
    {
      side: 'positive',
      left: 45,
      bay: southBay({ side: 'positive', endSideAngle: 60 }),
      locked: { side: 'positive', sideAngle: 45 },
    },
  ] as const)(
    'gives both sides the angle of the left side, $left degrees, when it is pressed for a bay on the $side side',
    async ({ bay, locked }) => {
      const { session } = renderBayInspector(bay)

      await pressLock()

      expect(storedBay(session)).toEqual(southBay(locked))
      expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    },
  )

  it('shows itself released after one undo brings the second side angle back', async () => {
    const bay = southBay({ endSideAngle: 60 })
    const { session } = renderBayInspector(bay)
    await pressLock()

    act(() => session.undo())

    expect(storedBay(session)).toEqual(bay)
    expect(session.canUndo()).toBe(false)
    expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
  })

  it('leaves the angle of the right side to be typed by itself once it is released', async () => {
    const { session } = renderBayInspector()
    await pressLock()

    await enter('Right side angle', '60')

    expect(storedBay(session)).toEqual(southBay({ sideAngle: 60, endSideAngle: 45 }))
  })
})

// The sample bay is 600 deep, so no side of it can be 10000 mm long.
describe('an entry left in the right side of a bay when the lock makes it read-only', () => {
  it.each([
    { label: 'Right side angle', entry: '5', stored: '45' },
    { label: 'Right side', entry: 'abc', stored: '0.849' },
    { label: 'Right side', entry: '10000 mm', stored: '0.849' },
  ])(
    'gives way to the stored value, unmarked, after $entry was refused in $label',
    async ({ label, entry, stored }) => {
      const { session } = renderBayInspector()
      await pressLock()
      await enter(label, entry)
      expect(screen.getByLabelText(label)).toHaveValue(entry)

      await pressLock()

      const field = screen.getByLabelText(label)
      expect(field).toHaveValue(stored)
      expect(field).not.toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveAccessibleDescription(HINT)
      expect(storedBay(session)).toEqual(southBay())
      expect(session.canUndo()).toBe(false)
    },
  )
})

// The sample bay is 600 deep, so a side 1200 mm long stands at 30 degrees to the wall.
describe('a side length typed while both sides of a canted bay are kept equal', () => {
  it.each(['negative', 'positive'] as const)(
    'gives both sides the length in one undo step, on a bay on the %s side of its wall',
    async (side) => {
      const bay = southBay({ side })
      const { session } = renderBayInspector(bay)

      await enter('Left side', '1200 mm')

      expect(storedBay(session)).toEqual(southBay({ side, sideAngle: expect.closeTo(30, 5) }))
      expect(storedBay(session)).not.toHaveProperty('endSideAngle')
      expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByLabelText('Right side')).toHaveValue('1.2')
      expect(screen.getByLabelText('Right side angle')).toHaveValue('30')
      act(() => session.undo())
      expect(storedBay(session)).toEqual(bay)
      expect(session.canUndo()).toBe(false)
    },
  )
})

const STATUS_LINE = /to match the left side/

describe('the status line of the lock of a bay inspector', () => {
  afterEach(resetBayMeasureFace)

  // Facet walls of 100 mm on a 150 mm host show 625 of the depth inside, so a side at 60 degrees
  // reads 0.722 at the inner face and 0.664 at the outer face.
  it.each([
    { face: 'Outer face', length: '0.693', bay: southBay({ endSideAngle: 60 }) },
    { face: 'Outer face', length: '0.849', bay: southBay({ side: 'positive', endSideAngle: 60 }) },
    {
      face: 'Inner face',
      length: '0.722',
      bay: southBay({ endSideAngle: 60, wallThickness: 100 }),
    },
  ])(
    'says that the right side was set to $length m, as the field shows it at the $face',
    async ({ face, length, bay }) => {
      renderBayInspector(bay)
      await userEvent.setup().click(screen.getByRole('button', { name: face }))

      await pressLock()

      expect(screen.getByLabelText('Right side')).toHaveValue(length)
      expect(screen.getByRole('status').textContent).toBe(
        `Right side set to ${length} m to match the left side.`,
      )
    },
  )

  it('adds no undo step and says nothing when the lock changes no side', async () => {
    const { session } = renderBayInspector()

    await pressLock()
    await pressLock()

    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
    expect(storedBay(session)).toEqual(southBay())
    expect(session.canUndo()).toBe(false)
    expect(screen.queryByText(STATUS_LINE)).toBeNull()
  })

  it('says nothing about the right side when a rule refuses the lock', async () => {
    renderBayInspector(southBay({ width: 1800, sideAngle: 80, endSideAngle: 30 }))

    await pressLock()

    expect(screen.getByText(BAY_MESSAGES.frontTooShort)).toBeInTheDocument()
    expect(screen.queryByText(STATUS_LINE)).toBeNull()
  })
})
