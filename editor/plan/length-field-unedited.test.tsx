import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  type UnitPreferences,
} from '../../core'
import { LengthField } from './length-field'

afterEach(cleanup)

// 304.8 mm shows as 0.305 m, which reads back as 305 mm, so a commit would move it.
const UNSHOWN_PRECISION_MM = 304.8
const ROUND_TRIP_MM = 900
// 2438 mm shows as 7.9987 ft in the default imperial entry, which reads back as 2438.095 mm
const IMPERIAL_UNSHOWN_PRECISION_MM = 2438

function renderField(valueMm: number, preferences: UnitPreferences) {
  const onCommitMm = vi.fn<(mm: number) => void>()
  render(
    <>
      <LengthField
        inputId="width"
        label="Width"
        valueMm={valueMm}
        preferences={preferences}
        onCommitMm={onCommitMm}
      />
      <button type="button">After</button>
    </>,
  )
  return onCommitMm
}

describe('LengthField without an edit', () => {
  it.each([
    ['a metric value the shown precision cannot hold', UNSHOWN_PRECISION_MM, 'metric'],
    ['a metric value the shown precision holds', ROUND_TRIP_MM, 'metric'],
    [
      'an imperial value the shown precision cannot hold',
      IMPERIAL_UNSHOWN_PRECISION_MM,
      'imperial',
    ],
  ])('commits nothing when focus passes through %s', async (_what, valueMm, system) => {
    const preferences =
      system === 'metric' ? DEFAULT_METRIC_PREFERENCES : DEFAULT_IMPERIAL_PREFERENCES
    const onCommitMm = renderField(valueMm, preferences)
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Width'))
    await user.tab()

    expect(onCommitMm).not.toHaveBeenCalled()
  })
})
