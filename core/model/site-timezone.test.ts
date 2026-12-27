import { describe, expect, it } from 'vitest'
import { daylightSiteFor, ruleBreaksOf, timezoneOf, type Site } from '../index'
import { createEmptyProject } from './factories'

const UNKNOWN_NAMES = ['Eastern', 'New York', 'GMT+5']

function projectWithTimezone(timezone: string) {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.site = { timezone }
  return project
}

describe('the timezone of a site', () => {
  it.each([
    ['no site', undefined],
    ['a site with no timezone', {}],
    ['an empty timezone', { timezone: '' }],
    ['a timezone of spaces', { timezone: '  ' }],
  ] satisfies [string, Site | undefined][])('is none for %s', (_what, site) => {
    expect(timezoneOf(site)).toEqual({ status: 'none' })
  })

  it('is known without the spaces around the stored name', () => {
    expect(timezoneOf({ timezone: ' America/New_York ' })).toEqual({
      status: 'known',
      name: 'America/New_York',
    })
  })

  it('is known with the case of the stored name kept', () => {
    expect(timezoneOf({ timezone: 'america/new_york' })).toEqual({
      status: 'known',
      name: 'america/new_york',
    })
  })

  it.each(UNKNOWN_NAMES)('is unknown for %s, which keeps its name', (name) => {
    expect(timezoneOf({ timezone: name })).toEqual({ status: 'unknown', name })
  })
})

describe('the sun at a site whose stored timezone has a space after it', () => {
  it('is placed by the clock of that timezone', () => {
    const site: Site = {
      latLong: { latitude: 40.7, longitude: -74 },
      timezone: 'America/New_York ',
    }

    expect(daylightSiteFor(site, { x: 0, y: 1 }, '2026-06-21').utcOffsetMinutes).toBe(-240)
  })
})

describe('a stored timezone, as a rule of the project', () => {
  it.each(UNKNOWN_NAMES)('is one break with no elements for %s', (name) => {
    expect(ruleBreaksOf(projectWithTimezone(name))).toEqual([
      {
        rule: 'site/timezone',
        message: 'The timezone must be a name such as America/New_York or Europe/London',
        elements: [],
      },
    ])
  })

  it.each(['', '  ', 'America/New_York ', 'america/new_york'])('is no break for "%s"', (name) => {
    expect(ruleBreaksOf(projectWithTimezone(name))).toEqual([])
  })
})
