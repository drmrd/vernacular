import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { DEFAULT_ENVIRONMENT_STATE, type EnvironmentState, type Site } from '../../core'
import { EnvironmentPanel } from './environment-panel'

afterEach(cleanup)

const LAT_LONG = { latitude: 48.86, longitude: 2.35 }

const NO_TIMEZONE_NOTICE =
  'The site has no timezone, so solar time is estimated from its longitude. Set the timezone ' +
  'in the Site panel for exact sun angles.'
const SAMPLE_DAYLIGHT_NOTICE =
  'Sample daylight. Set the location and north in the Site panel for true sun angles.'
const ANY_TIMEZONE_NOTICE = /so solar time is estimated/

function unknownTimezoneNotice(name: string): string {
  return (
    `The timezone "${name}" is not known, so solar time is estimated from the longitude of ` +
    'the site. Set the timezone in the Site panel for exact sun angles.'
  )
}

function renderPanel(site: Site, style: EnvironmentState['style'] = 'daylight'): void {
  render(
    <EnvironmentPanel
      site={site}
      environment={{ ...DEFAULT_ENVIRONMENT_STATE, style }}
      onEnvironmentChange={vi.fn()}
    />,
  )
}

const locationLine = () => screen.getByText(/^Latitude /)

describe('the Environment panel for a site with a blank timezone', () => {
  it.each(['', '  '])('says that the site has no timezone for "%s"', (timezone) => {
    renderPanel({ latLong: LAT_LONG, timezone })

    expect(screen.getByText(NO_TIMEZONE_NOTICE)).toBeInTheDocument()
    expect(locationLine()).not.toHaveTextContent('timezone')
  })
})

describe('the Environment panel for a stored timezone that is not known', () => {
  it('names it in the notice and not as the timezone in use', () => {
    renderPanel({ latLong: LAT_LONG, timezone: 'Eastern' })

    expect(screen.getByText(unknownTimezoneNotice('Eastern'))).toBeInTheDocument()
    expect(screen.queryByText(NO_TIMEZONE_NOTICE)).toBeNull()
    expect(locationLine()).not.toHaveTextContent('timezone')
  })
})

describe('the Environment panel for a known timezone', () => {
  it.each(['Europe/Paris', 'Europe/Paris '])(
    'lists "%s" without spaces and gives no notice',
    (timezone) => {
      renderPanel({ latLong: LAT_LONG, timezone })

      expect(screen.queryByText(ANY_TIMEZONE_NOTICE)).toBeNull()
      expect(locationLine().textContent).toMatch(/timezone Europe\/Paris$/)
    },
  )
})

describe('the timezone notices of the Environment panel', () => {
  it('are not given in drafting', () => {
    renderPanel({ latLong: LAT_LONG, timezone: 'Eastern' }, 'drafting')

    expect(screen.queryByText(ANY_TIMEZONE_NOTICE)).toBeNull()
  })

  it('are not given beside the sample daylight notice', () => {
    renderPanel({ timezone: 'Eastern' })

    expect(screen.getByText(SAMPLE_DAYLIGHT_NOTICE)).toBeInTheDocument()
    expect(screen.queryByText(ANY_TIMEZONE_NOTICE)).toBeNull()
  })
})
