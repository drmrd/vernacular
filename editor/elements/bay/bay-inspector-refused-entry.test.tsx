import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { BAY_MESSAGES, type Bay } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWalls,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { SAMPLE_WINDOW, sampleBowBay } from '../../../core/bay/bay-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF, resetBayMeasureFace, storedBay } from './bay-inspector-test-support'

afterEach(() => {
  cleanup()
  resetBayMeasureFace()
})

interface RefusedEntry {
  what: string
  bay: Bay
  wallThickness: number
  /** Whether to pick the front facet, whose window the field reads. */
  onTheFront: boolean
  label: string
  refused: string
  message: string
}

/** A front with 900 mm between its jambs, and a window of 500 mm in the middle of it. */
const WITH_A_FRONT_WINDOW = southBay({
  facets: [{}, { window: { ...SAMPLE_WINDOW, width: 500 } }, {}],
})

const REFUSED: RefusedEntry[] = [
  {
    what: 'a width that no bow on the wall can have',
    bay: sampleBowBay({ id: 'bay-1', side: 'negative' }),
    wallThickness: 316,
    onTheFront: false,
    label: 'Width',
    refused: '75',
    message: 'No bow window on this wall can have that size',
  },
  {
    what: 'a window position past the jamb',
    bay: WITH_A_FRONT_WINDOW,
    wallThickness: 200,
    onTheFront: true,
    label: 'Window position',
    refused: '1',
    message: BAY_MESSAGES.windowOffTheFacet,
  },
]

async function refuse({ bay, wallThickness, onTheFront, label, refused }: RefusedEntry) {
  const walls = houseWalls().map((wall) => ({ ...wall, thickness: wallThickness }))
  const { session } = renderElementInspector(bayEditor, {
    project: houseProject(houseFloor([bay], { walls })),
    element: BAY_REF,
    activeFloorId: HOUSE_FLOOR_ID,
  })
  const user = userEvent.setup()
  if (onTheFront) await user.selectOptions(screen.getByLabelText('Facet'), 'Front')
  const units = within(screen.getByRole('group', { name: `${label} unit` }))
  await user.click(units.getByRole('button', { name: 'cm' }))
  const field = screen.getByLabelText<HTMLInputElement>(label)
  const shown = field.value
  await user.clear(field)
  await user.type(field, `${refused}{Enter}`)
  return { session, user, field, shown, centimeters: units.getByRole('button', { name: 'cm' }) }
}

describe.each(REFUSED)('$what, typed in centimeters', (entry) => {
  it('says why, and keeps the text, the focus, the unit, and the bay', async () => {
    const { session, field, centimeters } = await refuse(entry)

    expect(field).toHaveAccessibleDescription(entry.message)
    expect(field).toHaveValue(entry.refused)
    expect(field).toHaveFocus()
    expect(centimeters).toHaveAttribute('aria-pressed', 'true')
    expect(storedBay(session)).toEqual(entry.bay)
    expect(session.canUndo()).toBe(false)
  })

  it('gives way to the stored text in centimeters on Escape', async () => {
    const { session, user, field, shown, centimeters } = await refuse(entry)
    expect(shown).not.toBe('')

    await user.keyboard('{Escape}')

    expect(field).toHaveValue(shown)
    expect(field).not.toHaveAccessibleDescription()
    expect(field).toHaveFocus()
    expect(centimeters).toHaveAttribute('aria-pressed', 'true')
    await user.tab()
    expect(storedBay(session)).toEqual(entry.bay)
    expect(session.canUndo()).toBe(false)
  })
})
