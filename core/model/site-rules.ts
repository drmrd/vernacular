import { MAX_LENGTH_MM } from '../units/length-bounds'
import { checkNumber, requireRule } from './require-rule'
import type { LatLong } from './site'
import { timezoneOf } from './site-timezone'

const MAXIMUM_LATITUDE = 90
const MAXIMUM_LONGITUDE = 180

/** The sentence for a latitude and longitude that name no place. */
export const SITE_LOCATION_MESSAGE = `The latitude must be between -${MAXIMUM_LATITUDE} and ${MAXIMUM_LATITUDE} degrees, and the longitude between -${MAXIMUM_LONGITUDE} and ${MAXIMUM_LONGITUDE}`

/**
 * Whether the site may take the latitude and longitude: each is in its range, or is the one that
 * the site has stored. The two are set together, so a stored one out of range must not stop a
 * change to the other.
 */
export function isSiteLocation({ latitude, longitude }: LatLong, stored?: LatLong): boolean {
  return (
    (Math.abs(latitude) <= MAXIMUM_LATITUDE || latitude === stored?.latitude) &&
    (Math.abs(longitude) <= MAXIMUM_LONGITUDE || longitude === stored?.longitude)
  )
}

export function requireSiteLocation(latLong: LatLong, stored?: LatLong): void {
  requireRule(isSiteLocation(latLong, stored), 'site/location', SITE_LOCATION_MESSAGE)
}

export function requireNorthBearing(northBearing: number): void {
  requireRule(
    Number.isFinite(northBearing),
    'site/location',
    'The north bearing must be a number of degrees',
  )
}

/** The sentence for a timezone that the computer does not know. */
export const SITE_TIMEZONE_MESSAGE =
  'The timezone must be a name such as America/New_York or Europe/London'

/** Requires a known timezone. An empty one, or one of spaces, says that there is none and passes. */
export function requireSiteTimezone(timezone: string): void {
  requireRule(timezoneOf({ timezone }).status !== 'unknown', 'site/timezone', SITE_TIMEZONE_MESSAGE)
}

export function requireGroundLevel(gradeElevation: number): void {
  checkNumber(gradeElevation, (value) => Math.abs(value) <= MAX_LENGTH_MM, {
    rule: 'site/ground-level',
    message: 'The ground level must be a number within 100 m of floor zero.',
  })
}
