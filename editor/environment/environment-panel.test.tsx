import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, within, cleanup, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DEFAULT_ENVIRONMENT_STATE, type EnvironmentState, type Site } from '../../core'
import { EnvironmentPanel } from './environment-panel'

const SITE_WITH_TIMEZONE: Site = {
  latLong: { latitude: 42.36, longitude: -71.06 },
  timezone: 'America/New_York',
}

const SITE_WITHOUT_TIMEZONE: Site = {
  latLong: { latitude: 42.36, longitude: -71.06 },
}

const SAMPLE_DAYLIGHT_NOTICE =
  'Sample daylight. Set the location and north in the Site panel for true sun angles.'

const MISSING_TIMEZONE_NOTICE =
  'The site has no timezone, so solar time is estimated from its longitude. Set the timezone ' +
  'in the Site panel for exact sun angles.'

const SCHEMATIC_LIGHTING_NOTICE =
  'Schematic lighting uses a fixed rig, so the observation time and cloud cover change nothing. ' +
  'Switch to realistic lighting to scrub the sun.'

const DRAFTING_NOTICE =
  'Drafting uses even light, so the time and cloud cover change nothing. ' +
  'Switch to Daylight to move the sun.'

// The observation and cloud controls only reach the render under daylight, so the
// cases that drive them start from a daylight environment on a located site.
const DAYLIGHT_ENVIRONMENT: EnvironmentState = { ...DEFAULT_ENVIRONMENT_STATE, style: 'daylight' }

// The sample notice is a status region whose whole text is the notice.
function sampleDaylightNotices(): HTMLElement[] {
  return screen.queryAllByRole('status').filter((n) => n.textContent === SAMPLE_DAYLIGHT_NOTICE)
}

function renderPanel(site: Site | undefined, environment: EnvironmentState): void {
  render(<EnvironmentPanel site={site} environment={environment} onEnvironmentChange={vi.fn()} />)
}

afterEach(cleanup)

describe('EnvironmentPanel', () => {
  it('calls onEnvironmentChange with the daylight style while preserving every other field when Daylight is pressed', async () => {
    const environment: EnvironmentState = {
      ...DEFAULT_ENVIRONMENT_STATE,
      cloudCover: 0.4,
      colorCheck: true,
      observedAt: { date: '2026-03-20', minutesSinceMidnight: 600 },
    }
    const onEnvironmentChange = vi.fn()
    const user = userEvent.setup()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    const styleGroup = screen.getByRole('group', { name: 'View style' })
    await user.click(within(styleGroup).getByRole('button', { name: 'Daylight' }))

    expect(onEnvironmentChange).toHaveBeenCalledWith({ ...environment, style: 'daylight' })
  })

  it('shows the site coordinates and timezone with no sample daylight notice when the site has a location and timezone', () => {
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={{ ...DEFAULT_ENVIRONMENT_STATE, style: 'daylight' }}
        onEnvironmentChange={vi.fn()}
      />,
    )

    expect(screen.getByText(/42\.36/)).toBeInTheDocument()
    expect(screen.getByText(/-71\.06/)).toBeInTheDocument()
    expect(screen.getByText(/America\/New_York/)).toBeInTheDocument()
    expect(sampleDaylightNotices()).toHaveLength(0)
  })

  it.each([
    ['no site', undefined],
    ['an empty site', {}],
    ['a site with only a north bearing of 0.5', { northBearing: 0.5 }],
    ['a site with only a north bearing of pi', { northBearing: Math.PI }],
  ] satisfies [string, Site | undefined][])(
    'shows the sample daylight notice as a status when daylight is selected and there is %s',
    (_label, site) => {
      renderPanel(site, DAYLIGHT_ENVIRONMENT)

      expect(sampleDaylightNotices()).toHaveLength(1)
    },
  )

  it('shows no sample daylight notice when the site has a location and no north bearing', () => {
    renderPanel(SITE_WITHOUT_TIMEZONE, DAYLIGHT_ENVIRONMENT)

    expect(sampleDaylightNotices()).toHaveLength(0)
  })

  it('explains drafting by its even-light notice, not the schematic one or the sample daylight notice, even with no coordinates', () => {
    renderPanel(undefined, { ...DEFAULT_ENVIRONMENT_STATE, style: 'drafting' })

    expect(sampleDaylightNotices()).toHaveLength(0)
    expect(screen.queryByText(SCHEMATIC_LIGHTING_NOTICE)).toBeNull()
    expect(screen.getByText(DRAFTING_NOTICE)).toBeInTheDocument()
  })

  it('shows the missing-timezone notice when daylight is selected and the site has coordinates but no timezone', () => {
    renderPanel(SITE_WITHOUT_TIMEZONE, DAYLIGHT_ENVIRONMENT)

    expect(screen.getByText(MISSING_TIMEZONE_NOTICE)).toBeInTheDocument()
  })

  it('does not show the missing-timezone notice in drafting even when the site has no timezone', () => {
    renderPanel(SITE_WITHOUT_TIMEZONE, { ...DEFAULT_ENVIRONMENT_STATE, style: 'drafting' })

    expect(screen.queryByText(MISSING_TIMEZONE_NOTICE)).toBeNull()
  })

  it('shows that the location is not set when the site has no coordinates', () => {
    render(
      <EnvironmentPanel
        site={undefined}
        environment={DEFAULT_ENVIRONMENT_STATE}
        onEnvironmentChange={vi.fn()}
      />,
    )

    expect(screen.getByText('Location: not set')).toBeInTheDocument()
  })
})

describe('EnvironmentPanel view style', () => {
  it('names the segmented control View style with Daylight and Drafting, pressing the current style', () => {
    renderPanel(SITE_WITH_TIMEZONE, { ...DEFAULT_ENVIRONMENT_STATE, style: 'drafting' })

    const styleGroup = screen.getByRole('group', { name: 'View style' })
    expect(
      within(styleGroup)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Daylight', 'Drafting'])
    expect(within(styleGroup).getByRole('button', { name: 'Drafting' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

describe('EnvironmentPanel sun controls under drafting', () => {
  it.each([
    ['observation date and time', () => screen.getByLabelText(/observation date and time/i)],
    ['time of day', () => screen.getByRole('slider', { name: /time of day/i })],
    ['cloud cover', () => screen.getByRole('slider', { name: /cloud cover/i })],
  ])(
    'keeps the %s control focusable but unavailable, naming the drafting notice as its reason',
    (_name, find) => {
      renderPanel(SITE_WITH_TIMEZONE, { ...DEFAULT_ENVIRONMENT_STATE, style: 'drafting' })

      const control = find()
      const reasonId = control.getAttribute('aria-describedby')

      expect(control).toHaveAttribute('aria-disabled', 'true')
      expect(control).toBeEnabled()
      control.focus()
      expect(control).toHaveFocus()
      expect(reasonId).toBeTruthy()
      expect(document.getElementById(reasonId ?? '')?.textContent).toBe(DRAFTING_NOTICE)
    },
  )

  it('leaves the observation and cloud controls live under daylight, with no drafting notice', () => {
    renderPanel(SITE_WITH_TIMEZONE, DAYLIGHT_ENVIRONMENT)

    expect(screen.getByLabelText(/observation date and time/i)).not.toHaveAttribute('aria-disabled')
    expect(screen.getByRole('slider', { name: /time of day/i })).not.toHaveAttribute(
      'aria-disabled',
    )
    expect(screen.getByRole('slider', { name: /cloud cover/i })).not.toHaveAttribute(
      'aria-disabled',
    )
    expect(screen.queryByText(DRAFTING_NOTICE)).toBeNull()
  })
})

describe('EnvironmentPanel observation date and time', () => {
  it('seeds the observation date-and-time input from observedAt and reports the parsed instant on change', () => {
    const environment: EnvironmentState = {
      ...DAYLIGHT_ENVIRONMENT,
      observedAt: { date: '2026-06-21', minutesSinceMidnight: 720 },
    }
    const onEnvironmentChange = vi.fn()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    const input = screen.getByLabelText(/observation date and time/i)
    expect(input).toHaveValue('2026-06-21T12:00')

    fireEvent.change(input, { target: { value: '2026-12-04T16:00' } })

    expect(onEnvironmentChange).toHaveBeenCalledWith({
      ...environment,
      observedAt: { date: '2026-12-04', minutesSinceMidnight: 960 },
    })
  })

  it('does not call onEnvironmentChange when the observation date-and-time input is cleared', () => {
    const environment: EnvironmentState = {
      ...DAYLIGHT_ENVIRONMENT,
      observedAt: { date: '2026-06-21', minutesSinceMidnight: 720 },
    }
    const onEnvironmentChange = vi.fn()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    fireEvent.change(screen.getByLabelText(/observation date and time/i), {
      target: { value: '' },
    })

    expect(onEnvironmentChange).not.toHaveBeenCalled()
  })

  it('does not call onEnvironmentChange for a malformed observation datetime value', () => {
    const environment: EnvironmentState = {
      ...DAYLIGHT_ENVIRONMENT,
      observedAt: { date: '2026-06-21', minutesSinceMidnight: 720 },
    }
    const onEnvironmentChange = vi.fn()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    // A browser without native datetime-local support renders this input as
    // plain text, so it can emit a value that does not match the
    // YYYY-MM-DDThh:mm shape. jsdom sanitizes malformed datetime-local values
    // before a change ever reaches React, so the input's type is switched to
    // text here to exercise that fallback path.
    const input = screen.getByLabelText(/observation date and time/i)
    input.setAttribute('type', 'text')

    fireEvent.change(input, { target: { value: 'not-a-datetime' } })

    expect(onEnvironmentChange).not.toHaveBeenCalled()
  })

  it('seeds a time-of-day slider from minutesSinceMidnight and preserves the date when it changes', () => {
    const environment: EnvironmentState = {
      ...DAYLIGHT_ENVIRONMENT,
      observedAt: { date: '2026-06-21', minutesSinceMidnight: 720 },
    }
    const onEnvironmentChange = vi.fn()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    const slider = screen.getByRole('slider', { name: /time of day/i })
    expect(slider).toHaveAttribute('min', '0')
    expect(slider).toHaveAttribute('max', '1439')
    expect(slider).toHaveValue('720')

    fireEvent.change(slider, { target: { value: '510' } })

    expect(onEnvironmentChange).toHaveBeenCalledWith({
      ...environment,
      observedAt: { date: '2026-06-21', minutesSinceMidnight: 510 },
    })
  })
})

describe('EnvironmentPanel cloud cover', () => {
  it('renders a cloud-cover dial seeded from cloudCover with a percentage readout', () => {
    const environment: EnvironmentState = { ...DAYLIGHT_ENVIRONMENT, cloudCover: 0.6 }
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={vi.fn()}
      />,
    )

    const dial = screen.getByRole('slider', { name: /cloud cover/i })
    expect(dial).toHaveAttribute('min', '0')
    expect(dial).toHaveAttribute('max', '1')
    expect(dial).toHaveValue('0.6')
    expect(screen.getByText('60%')).toBeInTheDocument()
  })

  it('reports a cloud-cover change when the dial moves', () => {
    const environment: EnvironmentState = { ...DAYLIGHT_ENVIRONMENT, cloudCover: 0.4 }
    const onEnvironmentChange = vi.fn()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    fireEvent.change(screen.getByRole('slider', { name: /cloud cover/i }), {
      target: { value: '0.6' },
    })

    expect(onEnvironmentChange).toHaveBeenCalledWith({ ...environment, cloudCover: 0.6 })
  })
})

describe('EnvironmentPanel color check', () => {
  it('renders the color-check toggle pressed when environment.colorCheck is true', () => {
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={{ ...DAYLIGHT_ENVIRONMENT, colorCheck: true }}
        onEnvironmentChange={vi.fn()}
      />,
    )

    expect(screen.getByRole('button', { name: /color check/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('reports the flipped colorCheck with every other field preserved when the color-check toggle is clicked', async () => {
    const environment: EnvironmentState = {
      ...DAYLIGHT_ENVIRONMENT,
      cloudCover: 0.4,
      observedAt: { date: '2026-03-20', minutesSinceMidnight: 600 },
      colorCheck: false,
    }
    const onEnvironmentChange = vi.fn()
    const user = userEvent.setup()
    render(
      <EnvironmentPanel
        site={SITE_WITH_TIMEZONE}
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
      />,
    )

    await user.click(screen.getByRole('button', { name: /color check/i }))

    expect(onEnvironmentChange).toHaveBeenCalledWith({ ...environment, colorCheck: true })
  })
})
