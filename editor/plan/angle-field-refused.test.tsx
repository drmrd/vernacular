import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'

afterEach(cleanup)

const HINT = 'Enter an angle in degrees, such as 45'
const SHOWN_DEGREES = 30

function fieldElement(degrees: number, commit: (radians: number) => void) {
  return <AngleField inputId="angle-under-test" rotation={degrees * DEG_TO_RAD} onCommit={commit} />
}

function renderField(degrees = SHOWN_DEGREES) {
  const commit = vi.fn()
  const view = render(fieldElement(degrees, commit))
  return { field: screen.getByLabelText('Angle (deg)'), commit, view }
}

async function replaceText(field: HTMLElement, text: string) {
  await userEvent.clear(field)
  if (text !== '') await userEvent.type(field, text)
}

const REFUSED_ENTRIES = [
  { what: 'letters', entry: 'abc' },
  { what: 'a comma for the point', entry: '4,5' },
  { what: 'a number followed by letters', entry: '45abc' },
  { what: 'an exponent', entry: '1e3' },
  { what: 'a number too large to hold', entry: '1e400' },
  { what: 'a lone minus sign', entry: '-' },
  { what: 'a plus sign before the number', entry: '+30' },
  { what: 'nothing', entry: '' },
]

describe('the shared angle field for an entry it cannot read as an angle', () => {
  it.each(REFUSED_ENTRIES)(
    'commits nothing and shows the hint with the invalid mark for $what, entered with Enter',
    async ({ entry }) => {
      const { field, commit } = renderField()

      await replaceText(field, entry)
      await userEvent.keyboard('{Enter}')

      expect(commit).not.toHaveBeenCalled()
      expect(screen.getByText(HINT)).toBeInTheDocument()
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveValue(entry)
    },
  )

  it.each(REFUSED_ENTRIES)(
    'keeps the text, the hint, and the invalid mark for $what once focus leaves the field',
    async ({ entry }) => {
      const { field, commit } = renderField()

      await replaceText(field, entry)
      await userEvent.tab()

      expect(commit).not.toHaveBeenCalled()
      expect(screen.getByText(HINT)).toBeInTheDocument()
      expect(field).toHaveAttribute('aria-invalid', 'true')
      expect(field).toHaveValue(entry)
    },
  )

  it('shows the angle again, without the hint or the mark, once the angle changes from outside', async () => {
    const { field, commit, view } = renderField()
    await replaceText(field, 'abc')
    await userEvent.tab()

    view.rerender(fieldElement(60, commit))

    expect(field).toHaveValue('60')
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
  })
})

describe('the shared angle field entries around the hint', () => {
  it('ties the hint to the field, so a screen reader announces it with the field', async () => {
    const { field } = renderField()

    await replaceText(field, 'abc')
    await userEvent.keyboard('{Enter}')

    expect(field).toHaveAccessibleDescription(HINT)
  })

  it('takes the angle of an entry padded with spaces, as the angle shown without them', async () => {
    const { field, commit } = renderField()

    await replaceText(field, '  45  ')
    await userEvent.keyboard('{Enter}')

    expect(commit).toHaveBeenCalledOnce()
    expect(commit).toHaveBeenCalledWith(45 * DEG_TO_RAD)
    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('clears the hint and the invalid mark at the keystroke that makes the text an angle', async () => {
    const { field, commit } = renderField()
    await replaceText(field, 'abc')
    await userEvent.keyboard('{Enter}')
    expect(field).toHaveAttribute('aria-invalid', 'true')

    await userEvent.clear(field)
    expect(field).toHaveAttribute('aria-invalid', 'true')
    await userEvent.type(field, '4')

    expect(screen.queryByText(HINT)).not.toBeInTheDocument()
    expect(field).not.toHaveAttribute('aria-invalid', 'true')
    expect(commit).not.toHaveBeenCalled()
  })
})
