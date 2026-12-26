import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import {
  enter,
  LOCK_NAME,
  lockButton,
  renderBayInspector,
  storedBay,
} from './bay-inspector-test-support'

afterEach(cleanup)

// The sample bay has walls 150 mm thick all round and sides at 45 degrees, so at the outer face it
// is 2462 mm wide with a front of 1262 mm and sides of 849 mm, and 600 mm deep. The metric fields
// read meters.
const FIELD_ORDER = [
  'Type',
  'Depth',
  'Left side',
  LOCK_NAME,
  'Right side',
  'Front',
  'Width',
  'Left side angle',
  'Right side angle',
]

function textOf(label: string): string {
  return (screen.getByLabelText(label) as HTMLInputElement).value
}

/** A field by its label, and the lock by its name. */
function controlNamed(name: string): HTMLElement {
  return name === LOCK_NAME ? lockButton() : screen.getByLabelText(name)
}

describe('the parts of the inspector of a bay', () => {
  it('has its Finish section after everything else about the bay', () => {
    renderBayInspector()

    const label = screen.getByText('Finish', { selector: '.ds-section-label' })
    const section = label.closest('.finish-section') as HTMLElement
    const roles = ['button', 'textbox', 'combobox']
    const others = roles
      .flatMap((role) => screen.queryAllByRole(role))
      .filter((control) => !section.contains(control))
    expect(others).toContain(screen.getByLabelText('Right side angle'))
    for (const control of others) {
      expect(
        control.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })
})

describe('the inspector of a bay', () => {
  it('shows the type, the depth, the sides and their lock, the front, the width, and the side angles in that order', () => {
    renderBayInspector()

    const fields = FIELD_ORDER.map(controlNamed)
    fields.slice(1).forEach((field, index) => {
      const before = fields[index] as HTMLElement
      expect(before.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
  })

  it('shows the sample bay at its outer face, with both sides kept equal', () => {
    renderBayInspector()

    expect(screen.getByLabelText('Type')).toHaveDisplayValue('Canted bay')
    expect(textOf('Depth')).toBe('0.6')
    expect(textOf('Left side')).toBe('0.849')
    expect(textOf('Front')).toBe('1.262')
    expect(textOf('Right side')).toBe('0.849')
    expect(textOf('Width')).toBe('2.462')
    expect(textOf('Left side angle')).toBe('45')
    expect(textOf('Right side angle')).toBe('45')
    expect(lockButton()).toHaveAttribute('aria-pressed', 'true')
  })

  it.each([
    { side: 'negative', left: '0.693', right: '0.849', leftAngle: '60', rightAngle: '45' },
    { side: 'positive', left: '0.849', right: '0.693', leftAngle: '45', rightAngle: '60' },
  ] as const)(
    'names the sides as seen from the room when the bay projects to the $side side of its wall',
    ({ side, ...shown }) => {
      renderBayInspector(southBay({ side, endSideAngle: 60 }))

      expect(textOf('Left side')).toBe(shown.left)
      expect(textOf('Right side')).toBe(shown.right)
      expect(textOf('Left side angle')).toBe(shown.leftAngle)
      expect(textOf('Right side angle')).toBe(shown.rightAngle)
      expect(lockButton()).toHaveAttribute('aria-pressed', 'false')
    },
  )

  it('shows a box bay with its two side lengths and no side angle', () => {
    renderBayInspector(sampleBoxBay({ side: 'negative' }))

    expect(screen.getByLabelText('Type')).toHaveDisplayValue('Box bay')
    expect(textOf('Depth')).toBe('0.45')
    expect(textOf('Left side')).toBe('0.45')
    expect(textOf('Right side')).toBe('0.45')
    expect(textOf('Front')).toBe('1.95')
    expect(textOf('Width')).toBe('1.95')
    expect(screen.queryByLabelText('Left side angle')).toBeNull()
    expect(screen.queryByLabelText('Right side angle')).toBeNull()
    expect(screen.getByText(/as seen from inside the room/)).toBeInTheDocument()

    const fields = FIELD_ORDER.filter((name) => !name.endsWith('angle')).map(controlNamed)
    fields.slice(1).forEach((field, index) => {
      const before = fields[index] as HTMLElement
      expect(before.compareDocumentPosition(field) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
  })

  // The table of section 9.2 of the spec: a typed value is read at the outer face, holds the values
  // in its "Stays" column, and lets the others follow.
  it.each([
    { what: 'depth', label: 'Depth', entry: '900 mm', changed: { depth: 900 } },
    {
      what: 'width',
      label: 'Width',
      entry: '3000 mm',
      changed: { width: expect.closeTo(2937.87, 1) },
    },
    {
      what: 'front',
      label: 'Front',
      entry: '1500 mm',
      changed: { width: expect.closeTo(2637.87, 1) },
    },
    {
      what: 'side nearer the start of the wall, which is the right side of this bay, released',
      label: 'Right side',
      entry: '1200 mm',
      released: true,
      changed: { sideAngle: expect.closeTo(30, 5), endSideAngle: 45 },
    },
    {
      what: 'side nearer the end of the wall, which is the left side of this bay, released',
      label: 'Left side',
      entry: '1200 mm',
      released: true,
      changed: { sideAngle: 45, endSideAngle: expect.closeTo(30, 5) },
    },
    {
      what: 'side nearer the end of the wall, which is the left side of this bay, for both sides',
      label: 'Left side',
      entry: '1200 mm',
      changed: { sideAngle: expect.closeTo(30, 5) },
    },
  ])('stores the $what typed at the outer face and keeps the rest', async (typed) => {
    const { session } = renderBayInspector()
    if (typed.released) {
      await userEvent.setup().click(lockButton())
    }

    await enter(typed.label, typed.entry)

    expect(storedBay(session)).toEqual({ ...southBay(), ...typed.changed })
  })

  it('sets both side angles from one while both sides are kept equal', async () => {
    const { session } = renderBayInspector()

    await enter('Left side angle', '60')

    expect(storedBay(session)).toEqual(southBay({ sideAngle: 60 }))
  })

  it('sets the angle of one side only after the lock is released', async () => {
    const user = userEvent.setup()
    const { session } = renderBayInspector()

    await user.click(lockButton())
    await enter('Left side angle', '60')

    expect(storedBay(session)).toEqual(southBay({ sideAngle: 45, endSideAngle: 60 }))
  })

  it.each([60, 22.5])(
    'stores exactly the %s degrees typed for the right side of a released bay',
    async (degrees) => {
      const { session } = renderBayInspector()
      await userEvent.setup().click(lockButton())

      await enter('Right side angle', String(degrees))

      expect(storedBay(session)).toEqual(southBay({ sideAngle: degrees, endSideAngle: 45 }))
    },
  )
})
