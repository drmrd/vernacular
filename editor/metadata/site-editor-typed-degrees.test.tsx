import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  setSiteLocation,
  setSiteTimezone,
  SITE_LOCATION_MESSAGE,
  type ProjectCommand,
  type SET_SITE_NORTH_BEARING,
  type Site,
} from '../../core'
import { SiteEditor } from './site-editor'

afterEach(cleanup)

const STORED: Site = { latLong: { latitude: 42.36, longitude: -71.06 } }
const HINT = 'Enter degrees as a number, such as 41.5. South and west are negative.'
const BEARING = 'North bearing (degrees)'

function renderSite(site: Site = STORED) {
  const dispatch = vi.fn()
  const user = userEvent.setup()
  const view = (shown: Site) => <SiteEditor units="metric" site={shown} dispatch={dispatch} />
  const { rerender } = render(view(site))
  return { dispatch, user, showSite: (next: Site) => rerender(view(next)) }
}

function field(label: string): HTMLInputElement {
  return screen.getByLabelText<HTMLInputElement>(label)
}

async function enter(user: ReturnType<typeof userEvent.setup>, label: string, text: string) {
  await user.clear(field(label))
  await user.type(field(label), `${text}{Enter}`)
}

describe('a site coordinate typed key by key', () => {
  it('keeps each key of a negative longitude as typed and sends it at Enter', async () => {
    const { dispatch, user } = renderSite()
    const longitude = field('Longitude')
    await user.clear(longitude)

    const shown: string[] = []
    for (const key of '-87.6') {
      await user.type(longitude, key)
      shown.push(longitude.value)
    }
    await user.keyboard('{Enter}')

    expect(shown).toEqual(['-', '-8', '-87', '-87.', '-87.6'])
    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 42.36, longitude: -87.6 })]])
  })

  it('sends nothing at an Enter that belongs to a text composition', async () => {
    const { dispatch, user } = renderSite()
    await user.clear(field('Latitude'))
    await user.type(field('Latitude'), '40')

    fireEvent.keyDown(field('Latitude'), { key: 'Enter', isComposing: true })

    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('a site coordinate that is no number', () => {
  it('stays in its field, marked, with a sentence that says what to type', async () => {
    const { dispatch, user } = renderSite()

    await user.clear(field('Longitude'))
    await user.type(field('Longitude'), '-')
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
    expect(field('Longitude')).toHaveValue('-')
    expect(field('Longitude')).toHaveAttribute('aria-invalid', 'true')
    expect(field('Longitude')).toHaveAccessibleDescription(HINT)
  })

  it('loses its mark as soon as its correction is typed', async () => {
    const { dispatch, user } = renderSite()
    await user.clear(field('Longitude'))
    await user.type(field('Longitude'), '-')
    await user.tab()

    await user.type(field('Longitude'), '8')

    expect(field('Longitude')).toHaveValue('-8')
    expect(field('Longitude')).not.toHaveAttribute('aria-invalid')
    expect(field('Longitude')).not.toHaveAccessibleDescription()
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('holds back the other coordinate until it is corrected, then sends both as one', async () => {
    const { dispatch, user, showSite } = renderSite()
    await user.clear(field('Longitude'))
    await user.type(field('Longitude'), '-')

    await enter(user, 'Latitude', '41')
    expect(dispatch).not.toHaveBeenCalled()
    await enter(user, 'Longitude', '-70')

    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 41, longitude: -70 })]])
    expect(field('Longitude')).not.toHaveAttribute('aria-invalid')
    showSite({ latLong: { latitude: 10, longitude: 20 } })
    expect(field('Latitude')).toHaveValue('10')
    expect(field('Longitude')).toHaveValue('20')
  })
})

describe('a refused coordinate dropped with Escape', () => {
  it('no longer holds back an edit of the other coordinate', async () => {
    const { dispatch, user } = renderSite()
    await user.clear(field('Longitude'))
    await user.type(field('Longitude'), '-{Escape}')

    await enter(user, 'Latitude', '41')

    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 41, longitude: -71.06 })]])
  })

  it('leaves the pending edit of the other coordinate to be sent', async () => {
    const { dispatch, user } = renderSite()
    await user.clear(field('Longitude'))
    await user.type(field('Longitude'), '-')
    await enter(user, 'Latitude', '41')
    expect(dispatch).not.toHaveBeenCalled()

    await user.click(field('Longitude'))
    await user.keyboard('{Escape}')
    expect(field('Latitude')).toHaveValue('41')
    await user.tab()

    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 41, longitude: -71.06 })]])
  })
})

describe('a stored coordinate that is written with an exponent', () => {
  it('goes unchanged with a new value of the other coordinate', async () => {
    const { dispatch, user } = renderSite({ latLong: { latitude: 1e-7, longitude: 20 } })

    await enter(user, 'Longitude', '-70')

    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 1e-7, longitude: -70 })]])
  })
})

describe('an empty site coordinate', () => {
  it('holds back an edit of the other coordinate until it is typed', async () => {
    const { dispatch, user } = renderSite()
    await user.clear(field('Latitude'))

    await enter(user, 'Longitude', '-70')
    expect(dispatch).not.toHaveBeenCalled()
    await enter(user, 'Latitude', '41')

    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 41, longitude: -70 })]])
  })

  it('is never sent as a zero for a site with no location', async () => {
    const { dispatch, user } = renderSite({})

    await enter(user, 'Latitude', '41')
    expect(dispatch).not.toHaveBeenCalled()
    await enter(user, 'Longitude', '-70')

    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 41, longitude: -70 })]])
  })
})

describe('a coordinate typed and then erased on a site with no location', () => {
  it.each(['Latitude', 'Longitude'])(
    'leaves %s unmarked and following the project',
    async (label) => {
      const { dispatch, user, showSite } = renderSite({})

      await user.type(field(label), '4{Backspace}')
      await user.tab()
      await user.tab()

      expect(dispatch).not.toHaveBeenCalled()
      expect(field('Latitude')).not.toHaveAttribute('aria-invalid')
      expect(field('Longitude')).not.toHaveAttribute('aria-invalid')
      showSite(STORED)
      expect(field('Latitude')).toHaveValue('42.36')
      expect(field('Longitude')).toHaveValue('-71.06')
    },
  )

  it('takes the mark off the other coordinate, which was never typed in', async () => {
    const { dispatch, user } = renderSite({})
    await user.type(field('Latitude'), '4')
    await user.tab()
    await user.tab()
    expect(field('Longitude')).toHaveAttribute('aria-invalid', 'true')

    await user.clear(field('Latitude'))
    await user.tab()

    expect(field('Latitude')).not.toHaveAttribute('aria-invalid')
    expect(field('Longitude')).not.toHaveAttribute('aria-invalid')
    expect(dispatch).not.toHaveBeenCalled()
  })

  it.each([
    { typed: 'Latitude', other: 'Longitude', backwards: false },
    { typed: 'Longitude', other: 'Latitude', backwards: true },
  ])(
    'takes the mark off $other when the edit of $typed is dropped with Escape',
    async ({ typed, other, backwards }) => {
      const { dispatch, user } = renderSite({})
      await user.type(field(typed), '41')
      await user.tab({ shift: backwards })
      await user.tab({ shift: !backwards })
      expect(field(other)).toHaveAttribute('aria-invalid', 'true')

      await user.keyboard('{Escape}')

      expect(field('Latitude')).not.toHaveAttribute('aria-invalid')
      expect(field('Longitude')).not.toHaveAttribute('aria-invalid')
      expect(dispatch).not.toHaveBeenCalled()
    },
  )
})

describe('a typed site location off the globe', () => {
  it('stays in its field with the sentence of the rule until it is corrected', async () => {
    const { dispatch, user } = renderSite()

    await enter(user, 'Latitude', '95')
    expect(dispatch).not.toHaveBeenCalled()
    expect(field('Latitude')).toHaveValue('95')
    expect(screen.getByText(SITE_LOCATION_MESSAGE)).toBeInTheDocument()
    await enter(user, 'Latitude', '41')

    expect(screen.queryByText(SITE_LOCATION_MESSAGE)).toBeNull()
    expect(dispatch.mock.calls).toEqual([[setSiteLocation({ latitude: 41, longitude: -71.06 })]])
  })
})

describe('a refused location typed back to the stored one', () => {
  it('drops the sentence of the rule and sends nothing', async () => {
    const { dispatch, user } = renderSite()
    await enter(user, 'Latitude', '95')

    await enter(user, 'Latitude', '42.36')

    expect(screen.queryByText(SITE_LOCATION_MESSAGE)).toBeNull()
    expect(dispatch).not.toHaveBeenCalled()
  })
})

describe('a typed timezone', () => {
  it('sends nothing and follows the project after it is erased from a site with none', async () => {
    const { dispatch, user, showSite } = renderSite({})

    await user.type(field('Timezone'), 'x{Backspace}{Enter}')

    expect(dispatch).not.toHaveBeenCalled()
    showSite({ timezone: 'Etc/UTC' })
    expect(field('Timezone')).toHaveValue('Etc/UTC')
  })

  it.each([
    { from: 'a new name', site: {}, keys: 'Etc/UTC{Enter}', sent: 'Etc/UTC' },
    {
      from: 'an emptied field',
      site: { timezone: 'Etc/UTC' },
      keys: '{Control>}a{/Control}{Backspace}{Enter}',
      sent: '',
    },
  ])('is sent at Enter for $from', async ({ site, keys, sent }) => {
    const { dispatch, user } = renderSite(site)

    await user.click(field('Timezone'))
    await user.keyboard(keys)

    expect(dispatch.mock.calls).toEqual([[setSiteTimezone(sent)]])
  })
})

describe('a typed north bearing', () => {
  it.each(['25', '29', '57', '115', '359'])(
    'reads back as %s, at Enter and from the stored angle',
    async (degrees) => {
      const { dispatch, user } = renderSite()

      await enter(user, BEARING, degrees)
      expect(field(BEARING)).toHaveValue(degrees)
      const sent = dispatch.mock.calls[0]?.[0] as ProjectCommand<typeof SET_SITE_NORTH_BEARING>
      cleanup()
      renderSite({ ...STORED, northBearing: sent.params.northBearing })

      expect(field(BEARING)).toHaveValue(degrees)
    },
  )
})

describe('site fields with no edit', () => {
  it('sends nothing at Enter over the latitude of a site with no location', async () => {
    const { dispatch, user } = renderSite({})

    await user.click(field('Latitude'))
    await user.keyboard('{Enter}')

    expect(dispatch).not.toHaveBeenCalled()
    expect(field('Latitude')).toHaveValue('')
    expect(field('Longitude')).toHaveValue('')
  })

  it('sends nothing when focus tabs through a site with no location', async () => {
    const { dispatch, user } = renderSite({})

    await user.click(field('Latitude'))
    for (const label of ['Longitude', BEARING, 'Timezone']) {
      await user.tab()
      expect(field(label)).toHaveFocus()
    }
    await user.tab()

    expect(dispatch).not.toHaveBeenCalled()
  })
})
