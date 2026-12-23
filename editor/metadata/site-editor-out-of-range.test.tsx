import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SiteEditor } from './site-editor'

afterEach(cleanup)

const SITE = { latLong: { latitude: 42.36, longitude: -71.06 } }

describe('a site location outside the globe', () => {
  it.each([
    [/latitude/i, '95'],
    [/latitude/i, '-95'],
    [/longitude/i, '200'],
  ])('is not sent when %s is committed as %s', async (field, typed) => {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<SiteEditor units="metric" site={SITE} dispatch={dispatch} />)

    const input = screen.getByLabelText(field)
    await user.clear(input)
    await user.type(input, `${typed}{Enter}`)

    expect(dispatch).not.toHaveBeenCalled()
  })
})
