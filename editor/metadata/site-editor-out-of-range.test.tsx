import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setSiteLocation } from '../../core'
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

describe('a site shown with a stored longitude off the globe', () => {
  const stored = { latLong: { latitude: 40, longitude: 200 } }

  async function commit(field: RegExp, typed: string) {
    const dispatch = vi.fn()
    const user = userEvent.setup()
    render(<SiteEditor units="metric" site={stored} dispatch={dispatch} />)
    const input = screen.getByLabelText(field)
    await user.clear(input)
    await user.type(input, `${typed}{Enter}`)
    return dispatch
  }

  it('sends a new latitude on the globe beside the stored longitude', async () => {
    const dispatch = await commit(/latitude/i, '41')

    expect(dispatch).toHaveBeenCalledWith(setSiteLocation({ latitude: 41, longitude: 200 }))
  })

  it.each([
    [/latitude/i, '95'],
    [/longitude/i, '190'],
  ])('still does not send %s committed as %s', async (field, typed) => {
    const dispatch = await commit(field, typed)

    expect(dispatch).not.toHaveBeenCalled()
  })
})
