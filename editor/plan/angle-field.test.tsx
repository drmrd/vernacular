import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'

afterEach(cleanup)

const NOT_A_ROUND_NUMBER_DEGREES = 33.690067525979785
const SHOWN_DEGREES = '33.69'

function renderField(degrees: number) {
  const commit = vi.fn()
  render(
    <>
      <AngleField inputId="angle-under-test" rotation={degrees * DEG_TO_RAD} onCommit={commit} />
      <button type="button">Next</button>
    </>,
  )
  return { field: screen.getByLabelText('Angle (deg)'), commit }
}

describe('the shared angle field when nobody has edited its text', () => {
  it('shows an angle that is not a round number in two decimals', () => {
    const { field } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    expect(field).toHaveValue(SHOWN_DEGREES)
  })

  it('commits nothing when focus passes through it and leaves', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.click(field)
    await userEvent.tab()

    expect(field).not.toHaveFocus()
    expect(commit).not.toHaveBeenCalled()
  })

  it('commits nothing on Enter', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.click(field)
    await userEvent.keyboard('{Enter}')

    expect(commit).not.toHaveBeenCalled()
  })

  it('commits nothing on a blur after text that was typed and then put back as it was seeded', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.type(field, '5{Backspace}')
    await userEvent.tab()

    expect(commit).not.toHaveBeenCalled()
  })
})

describe('the shared angle field after an edit', () => {
  it('commits the typed angle once on a blur', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.clear(field)
    await userEvent.type(field, '45')
    await userEvent.tab()

    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith(45 * DEG_TO_RAD)
  })

  it('commits the typed angle on Enter', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.clear(field)
    await userEvent.type(field, '45{Enter}')

    expect(commit).toHaveBeenCalledWith(45 * DEG_TO_RAD)
  })
})

describe('the shared angle field in a caller that does not remount it', () => {
  it('commits once when Enter is followed by a blur', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.clear(field)
    await userEvent.type(field, '45{Enter}')
    await userEvent.tab()

    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit).toHaveBeenCalledWith(45 * DEG_TO_RAD)
  })

  it('shows a finer angle in its short form after Enter, and commits the angle as typed', async () => {
    const { field, commit } = renderField(NOT_A_ROUND_NUMBER_DEGREES)

    await userEvent.clear(field)
    await userEvent.type(field, '30.456{Enter}')

    expect(field).toHaveValue('30.46')
    expect(commit).toHaveBeenCalledWith(30.456 * DEG_TO_RAD)
  })
})
