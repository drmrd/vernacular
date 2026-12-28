import { describe, expect, it } from 'vitest'
import { act, screen, within } from '@testing-library/react'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  assignSurfaceTreatment,
  patternTreatment,
} from '../../core'
import { expectRefusal, typeAndPause } from '../elements/live-inspector-test-support'
import { installFakeClock, typingUser } from '../plan/live-field-test-support'
import {
  BRICK_FIELDS,
  FLEMISH,
  MODULAR_BRICK,
  chooseSize,
  field,
  inSize,
  leaveField,
  renderBond,
  sizeList,
} from './cladding-values-brick-size-test-support'
import { LEFT, OTHER, paintOf } from './cladding-values-fixtures-test-support'
import { renderCladdingValues } from './cladding-values-test-support'

installFakeClock()

const JOINT_REFUSAL = 'The joint must be thinner than a course and shorter than a brick'
const PROJECTS = [
  {
    project: 'a metric',
    preferences: DEFAULT_METRIC_PREFERENCES,
    unit: 'mm',
    texts: ['194', '68', '10'],
  },
  {
    project: 'an imperial',
    preferences: DEFAULT_IMPERIAL_PREFERENCES,
    unit: 'in',
    texts: ['7.63', '2.67', '0.37'],
  },
]

/** A Flemish bond that stores no brick. */
const UNSIZED = patternTreatment('brick-flemish-bond', 67.7, FLEMISH.colors!)

const shownTexts = () => BRICK_FIELDS.map((name) => field(name).value)

function pressedUnits(label: string) {
  const picker = screen.getByRole('group', { name: `${label} unit` })
  return within(picker)
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent)
}

describe('a length typed for a brick', () => {
  it.each([
    ['Brick length', '250', { brick: { ...MODULAR_BRICK, length: 250 } }],
    ['Joint width', '12', { brick: { ...MODULAR_BRICK, joint: 12 } }],
    ['Course height', '80', { scale: 80 }],
  ])('in "%s" changes that length alone, as one undo step', async (name, text, change) => {
    const { session, stored } = renderBond(FLEMISH)

    await typeAndPause(field(name), text)
    await leaveField()

    expect(stored()).toStrictEqual({ ...FLEMISH, ...change })
    expect(sizeList()).toHaveDisplayValue('Custom size')
    act(() => {
      session.undo()
    })
    expect(stored()).toStrictEqual(FLEMISH)
    expect(session.canUndo()).toBe(false)
  })

  it('names the listed size that it makes, and keeps the focus in its field', async () => {
    const { stored } = renderBond(inSize(FLEMISH, 'us-standard'))

    await typeAndPause(field('Brick length'), '7 5/8 in')

    const brick = { ...MODULAR_BRICK, length: expect.closeTo(193.675, 6) }
    expect(stored()).toStrictEqual({ ...FLEMISH, brick })
    expect(sizeList()).toHaveDisplayValue('Modular')
    expect(field('Brick length')).toHaveFocus()
  })
})

describe('the length fields of a brick', () => {
  it.each(PROJECTS)('show the default brick in $project project', (row) => {
    const { preferences, unit, texts } = row

    renderBond(FLEMISH, preferences)

    expect(shownTexts()).toEqual(texts)
    expect(BRICK_FIELDS.map(pressedUnits)).toEqual(BRICK_FIELDS.map(() => [unit]))
  })

  it.each(PROJECTS)(
    'store nothing when they are left unchanged in $project project',
    async ({ preferences }) => {
      const { session, dispatch, stored } = renderBond(FLEMISH, preferences)

      for (const name of BRICK_FIELDS) {
        await typingUser().click(field(name))
        await leaveField()
      }

      expect(dispatch).not.toHaveBeenCalled()
      expect(session.canUndo()).toBe(false)
      expect(stored()).toStrictEqual(FLEMISH)
    },
  )

  it('have three different input ids', () => {
    renderBond(FLEMISH)

    const ids = BRICK_FIELDS.map((name) => field(name).id)

    expect(new Set(ids).size).toBe(BRICK_FIELDS.length)
    expect(ids).not.toContain('')
  })
})

async function leaveRefusedJoint(): Promise<void> {
  await typeAndPause(field('Joint width'), '80')
  await leaveField()
  expect(field('Joint width')).toHaveAttribute('aria-invalid', 'true')
}

function expectStoredJoint(): void {
  expect(field('Joint width')).toHaveValue('10')
  expect(field('Joint width')).not.toHaveAttribute('aria-invalid')
  expect(screen.queryByText(JOINT_REFUSAL)).not.toBeInTheDocument()
}

describe('a joint as thick as its course', () => {
  it('stays in its field with the message of the rule, and nothing is stored', async () => {
    const { session, stored } = renderBond(FLEMISH)

    await typeAndPause(field('Joint width'), '80')

    expectRefusal(field('Joint width'), JOINT_REFUSAL, 'status')
    expect(field('Joint width')).toHaveValue('80')
    expect(stored()).toStrictEqual(FLEMISH)
    expect(session.canUndo()).toBe(false)
  })

  it('gives way to the stored joint when a size with the same joint is chosen', async () => {
    renderBond(FLEMISH)
    await leaveRefusedJoint()

    await chooseSize('Norman')

    expectStoredJoint()
  })

  it('does not carry over to another surface in the same bond', async () => {
    const paint = paintOf([LEFT, FLEMISH], [OTHER, FLEMISH])
    const { show } = renderCladdingValues({ paint })
    await leaveRefusedJoint()

    show(OTHER)

    expectStoredJoint()
  })

  it('does not carry over to another bond in the same brick', async () => {
    const { session } = renderBond(FLEMISH)
    await leaveRefusedJoint()

    act(() => {
      session.dispatch(assignSurfaceTreatment(LEFT, { ...FLEMISH, patternId: 'brick-common-bond' }))
    })

    expectStoredJoint()
  })
})

describe('a bond that stores no brick', () => {
  it('shows the default brick', () => {
    renderBond(UNSIZED)

    expect(sizeList()).toHaveDisplayValue('Modular')
    expect(shownTexts()).toEqual(['194', '68', '10'])
  })

  it('stores a whole brick with the first typed length', async () => {
    const { stored } = renderBond(UNSIZED)

    await typeAndPause(field('Brick length'), '250')

    expect(stored()).toStrictEqual({ ...UNSIZED, brick: { ...MODULAR_BRICK, length: 250 } })
  })
})
