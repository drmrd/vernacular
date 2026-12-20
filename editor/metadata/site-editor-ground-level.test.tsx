import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  clearSiteGradeElevation,
  setSiteGradeElevation,
  type Site,
  type UnitSystem,
} from '../../core'
import { SiteEditor } from './site-editor'
import { rejectedOutcome } from '../plan/rejected-outcome-test-support'

afterEach(cleanup)

function renderGroundLevel(site: Site, units: UnitSystem): HTMLElement {
  render(<SiteEditor site={site} units={units} dispatch={vi.fn()} />)
  return screen.getByRole('textbox', { name: 'Ground level' })
}

describe('the ground level field of the site panel', () => {
  it('shows a ground level below floor zero in meters for a metric project', () => {
    expect(renderGroundLevel({ gradeElevation: -600 }, 'metric')).toHaveValue('-0.6')
  })

  it('shows a ground level below floor zero in feet for an imperial project', () => {
    expect(renderGroundLevel({ gradeElevation: -609.6 }, 'imperial')).toHaveValue('-2')
  })

  it('shows zero for a site with no ground level set', () => {
    expect(renderGroundLevel({}, 'metric')).toHaveValue('0')
  })
})

describe('the unit of the ground level field', () => {
  it('shows a metric project level in meters, selectable among metric units', () => {
    renderGroundLevel({ gradeElevation: -600 }, 'metric')
    const picker = screen.getByRole('group', { name: 'Ground level unit' })
    expect(within(picker).getByRole('button', { name: 'm' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(within(picker).getByRole('button', { name: 'cm' })).toBeInTheDocument()
  })

  it('shows an imperial project level in feet', () => {
    renderGroundLevel({ gradeElevation: -609.6 }, 'imperial')
    const picker = screen.getByRole('group', { name: 'Ground level unit' })
    expect(within(picker).getByRole('button', { name: 'ft' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('explains that the level is measured from the level of floor zero and is negative below it', () => {
    expect(renderGroundLevel({}, 'metric')).toHaveAccessibleDescription(
      'Measured from the level of floor zero. Below it is negative.',
    )
  })
})

describe('committing the ground level field', () => {
  async function typeLevel(text: string) {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<SiteEditor site={{}} units="metric" dispatch={dispatch} />)
    const field = screen.getByRole('textbox', { name: 'Ground level' })
    await user.clear(field)
    await user.type(field, text)
    return { dispatch, user }
  }

  it('dispatches one ground level change in millimeters when Enter is pressed', async () => {
    const { dispatch } = await typeLevel('-0.9{Enter}')

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0]).toEqual(setSiteGradeElevation(-900))
  })

  it('dispatches one ground level change when the field loses focus', async () => {
    const { dispatch, user } = await typeLevel('-0.9')
    expect(dispatch).not.toHaveBeenCalled()

    await user.tab()

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(dispatch.mock.calls[0]?.[0]).toEqual(setSiteGradeElevation(-900))
  })

  it('does not dispatch again when the field blurs right after Enter committed', async () => {
    const { dispatch, user } = await typeLevel('-0.9{Enter}')

    await user.tab()

    expect(dispatch).toHaveBeenCalledTimes(1)
  })
})

describe('emptying the ground level field', () => {
  it('dispatches one clear of the stored level and no set command when Enter is pressed', async () => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<SiteEditor site={{ gradeElevation: -900 }} units="metric" dispatch={dispatch} />)

    await user.clear(screen.getByRole('textbox', { name: 'Ground level' }))
    await user.keyboard('{Enter}')

    expect(dispatch.mock.calls.map((call) => call[0])).toEqual([clearSiteGradeElevation()])
  })
})

describe('a ground level the rule refuses', () => {
  const RULE_SENTENCE = 'The ground level must be a number within 100 m of floor zero.'

  it('keeps the typed text, marks the field invalid, and shows the rule sentence', async () => {
    const refusing = vi.fn(() =>
      rejectedOutcome({ rule: 'site/ground-level', message: RULE_SENTENCE, detail: null }),
    )
    const user = userEvent.setup()
    render(<SiteEditor site={{}} units="metric" dispatch={refusing} />)
    const field = screen.getByRole('textbox', { name: 'Ground level' })

    await user.clear(field)
    await user.type(field, '250{Enter}')

    expect(field).toHaveValue('250')
    expect(field).toHaveAttribute('aria-invalid', 'true')
    expect(field).toHaveAccessibleDescription(RULE_SENTENCE)
  })
})
