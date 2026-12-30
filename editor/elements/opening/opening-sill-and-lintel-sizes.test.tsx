import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { setOpeningSillOrLintel } from '../../../core'
import { GROUND, stoneStory, windowWith } from '../../../core/scene/opening-stones-test-support'
import { createEditorSession } from '../../../session/testing'
import {
  FOLLOW_STONE,
  SIZE_FIELDS,
  enter,
  fieldOf,
  inspect,
  listOf,
  projectWith,
  recordingDispatch,
  storedOpening,
  undo,
} from './opening-sill-and-lintel-fields-test-support'

afterEach(cleanup)

const TYPED_MM = 150
const SIX_INCHES_MM = 152.4
const MOST_TAB_PRESSES = 200

const EMPTYINGS = [
  { by: 'Enter', keys: (user: UserEvent) => user.keyboard('{Enter}') },
  { by: 'leaving the field', keys: (user: UserEvent) => user.tab() },
]

async function tabTo(user: UserEvent, target: HTMLElement): Promise<void> {
  for (let press = 0; press < MOST_TAB_PRESSES; press += 1) {
    if (document.activeElement === target) return
    await user.tab()
  }
  expect(target).toHaveFocus()
}

function pressedUnit(label: string) {
  const picker = within(screen.getByRole('group', { name: `${label} unit` }))
  return picker.getByRole('button', { pressed: true }).textContent
}

/** The sentence with which the command itself refuses a sill with no thickness. */
function zeroThicknessRefusal(): string {
  const session = createEditorSession(projectWith(windowWith()))
  const change = { part: 'sill', value: { kind: 'stone', height: 0 } } as const
  const outcome = session.dispatch(setOpeningSillOrLintel(GROUND, 'w', change))
  if (outcome.status !== 'rejected') throw new Error('A sill with no thickness is refused')
  return outcome.rejection.message
}

describe('the size fields of a stone sill and lintel', () => {
  it.each(SIZE_FIELDS)(
    'stores a size typed in $label as stone while the part follows the cladding',
    async ({ label, part, size }) => {
      const user = userEvent.setup()
      const { session } = inspect(windowWith(), { paint: stoneStory() })

      await enter(user, label, `${TYPED_MM}`)

      expect(storedOpening(session)[part]).toStrictEqual({ kind: 'stone', [size]: TYPED_MM })
      expect(listOf(part === 'sill' ? 'Sill' : 'Lintel')).toHaveDisplayValue('Stone')
      expect(fieldOf(label)).toHaveValue(`${TYPED_MM}`)
    },
  )

  it('stores a size when the field is left', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith(), { paint: stoneStory() })

    await user.clear(fieldOf('Sill thickness'))
    await user.type(fieldOf('Sill thickness'), `${TYPED_MM}`)
    await user.tab()

    expect(storedOpening(session).sill).toStrictEqual({ kind: 'stone', height: TYPED_MM })
  })

  it('keeps the stored sizes of a stone when another size is typed', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith({ sill: { kind: 'stone', height: 150 } }))

    await enter(user, 'Sill projection', '45')

    expect(storedOpening(session).sill).toStrictEqual({
      kind: 'stone',
      height: 150,
      projection: 45,
    })
  })

  it('removes a stored size that is cleared and shows the registry size', async () => {
    const user = userEvent.setup()
    const sill = { kind: 'stone', height: 150, projection: 45 } as const
    const { session } = inspect(windowWith({ sill }))

    await user.clear(fieldOf('Sill thickness'))
    await user.keyboard('{Enter}')

    expect(storedOpening(session).sill).toStrictEqual({ kind: 'stone', projection: 45 })
    expect(fieldOf('Sill thickness')).toHaveValue('135')
  })

  it.each(EMPTYINGS)(
    'keeps following the cladding when an unstored size is emptied, by $by',
    async ({ keys }) => {
      const user = userEvent.setup()
      const dispatch = recordingDispatch()
      inspect(windowWith(), { paint: stoneStory() }, dispatch)

      await user.clear(fieldOf('Sill thickness'))
      await keys(user)

      expect(dispatch).not.toHaveBeenCalled()
      expect(listOf('Sill')).toHaveDisplayValue(FOLLOW_STONE)
      expect(fieldOf('Sill thickness')).toHaveValue('135')
    },
  )

  it.each(EMPTYINGS)(
    'dispatches nothing when a stone lacks the size that is emptied, by $by',
    async ({ keys }) => {
      const user = userEvent.setup()
      const dispatch = recordingDispatch()
      inspect(windowWith({ sill: { kind: 'stone', height: 150 } }), {}, dispatch)

      await user.clear(fieldOf('Sill projection'))
      await keys(user)

      expect(dispatch).not.toHaveBeenCalled()
      expect(fieldOf('Sill projection')).toHaveValue('40')
    },
  )

  it('shows why a thickness of zero is refused and stores nothing', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith({ sill: { kind: 'stone', height: 150 } }))

    await enter(user, 'Sill thickness', '0')

    expect(screen.getByText(zeroThicknessRefusal())).toBeInTheDocument()
    expect(storedOpening(session).sill).toStrictEqual({ kind: 'stone', height: 150 })
  })

  it('shows the earlier size again after an undo', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith({ sill: { kind: 'stone', height: 150 } }))
    await enter(user, 'Sill thickness', '180')

    undo(session)

    expect(fieldOf('Sill thickness')).toHaveValue('150')
  })

  it.each([
    { units: 'metric', unit: 'mm' },
    { units: 'imperial', unit: 'in' },
  ] as const)('starts each size field of a $units project in $unit', ({ units, unit }) => {
    inspect(windowWith(), { units, paint: stoneStory() })

    for (const { label } of SIZE_FIELDS) {
      expect(pressedUnit(label)).toBe(unit)
    }
  })

  it('reads a bare number of an imperial project as inches', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith(), { units: 'imperial', paint: stoneStory() })

    await enter(user, 'Lintel height', '6')

    const { lintel } = storedOpening(session)
    expect(lintel?.kind === 'stone' ? lintel.height : undefined).toBeCloseTo(SIX_INCHES_MM)
  })

  it('lets the keyboard reach a list and store a size', async () => {
    const user = userEvent.setup()
    const { session } = inspect(windowWith(), { paint: stoneStory() })

    await tabTo(user, listOf('Sill'))
    expect(listOf('Sill')).toBeInstanceOf(HTMLSelectElement)
    await tabTo(user, fieldOf('Sill thickness'))
    await user.keyboard(`{Control>}a{/Control}${TYPED_MM}{Enter}`)

    expect(storedOpening(session).sill).toStrictEqual({ kind: 'stone', height: TYPED_MM })
  })
})
