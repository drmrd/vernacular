import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { periodLabel, UNSET_PERIOD, type PeriodId } from '../../core'
import { PeriodField } from './period-field'

const LABEL = 'Project period'
const HINT = 'Sets how new roofs and porches start. The ones already drawn stay as they are.'
const DATED_PERIODS: PeriodId[] = [
  'colonial',
  'early-republic',
  'antebellum',
  'victorian',
  'edwardian',
  'interwar',
  'postwar',
  'contemporary',
]
const OFFERED_OPTIONS = ['Not set', ...DATED_PERIODS.map((period) => periodLabel(period))]

function field(period: PeriodId, onPick: (period: PeriodId) => void = vi.fn()) {
  return <PeriodField inputId="project-period" label={LABEL} period={period} onPick={onPick} />
}

function periodSelect(): HTMLElement {
  return screen.getByRole('combobox', { name: LABEL })
}

function optionTexts(): (string | null)[] {
  const options = within(periodSelect()).getAllByRole('option')
  return options.map((option) => option.textContent)
}

function selectedText(): string | null {
  return screen.getByRole('option', { selected: true }).textContent
}

async function choose(optionName: string): Promise<void> {
  const option = screen.getByRole('option', { name: optionName })
  await userEvent.setup().selectOptions(periodSelect(), option)
}

afterEach(cleanup)

describe('PeriodField choices', () => {
  it('shows the stored period among Not set and then the dated periods with their years', () => {
    render(field('victorian'))

    expect(periodSelect()).toHaveValue('victorian')
    expect(optionTexts()).toEqual(OFFERED_OPTIONS)
  })

  it('selects Not set while no period is given', () => {
    render(field(UNSET_PERIOD))

    expect(selectedText()).toBe('Not set')
    expect(optionTexts()).toEqual(OFFERED_OPTIONS)
  })

  it.each(['modern', 'constructor'])(
    'keeps the unlisted period %s selected as a last choice without writing it',
    (period) => {
      const onPick = vi.fn()

      render(field(period, onPick))

      expect(periodSelect()).toHaveValue(period)
      expect(selectedText()).toBe(`${period} (not listed)`)
      expect(optionTexts()).toEqual([...OFFERED_OPTIONS, `${period} (not listed)`])
      expect(onPick).not.toHaveBeenCalled()
    },
  )

  it('drops the unlisted choice once a listed period is stored', () => {
    const { rerender } = render(field('modern'))

    rerender(field('edwardian'))

    expect(periodSelect()).toHaveValue('edwardian')
    expect(optionTexts()).toEqual(OFFERED_OPTIONS)
  })
})

describe('PeriodField picking', () => {
  it('picks the chosen period and keeps showing the stored one until it changes', async () => {
    const onPick = vi.fn()
    render(field('victorian', onPick))

    await choose('Edwardian, c. 1901-1918')

    expect(onPick.mock.calls).toEqual([['edwardian']])
    expect(periodSelect()).toHaveValue('victorian')
  })

  it('picks the unset period when Not set is chosen', async () => {
    const onPick = vi.fn()
    render(field('victorian', onPick))

    await choose('Not set')

    expect(onPick.mock.calls).toEqual([[UNSET_PERIOD]])
  })
})

describe('PeriodField hint', () => {
  it('describes the select with its hint', () => {
    render(
      <PeriodField
        inputId="project-period"
        label={LABEL}
        period="victorian"
        hint={HINT}
        onPick={vi.fn()}
      />,
    )

    expect(periodSelect()).toHaveAccessibleDescription(HINT)
  })

  it('gives the select no description without a hint', () => {
    render(field('victorian'))

    expect(periodSelect()).not.toHaveAccessibleDescription()
  })
})
