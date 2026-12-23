import { requireRule } from './require-rule'
import type { LatLong } from './site'

const MAXIMUM_LATITUDE = 90
const MAXIMUM_LONGITUDE = 180

/** The sentence for a latitude and longitude that name no place. */
export const SITE_LOCATION_MESSAGE = `The latitude must be between -${MAXIMUM_LATITUDE} and ${MAXIMUM_LATITUDE} degrees, and the longitude between -${MAXIMUM_LONGITUDE} and ${MAXIMUM_LONGITUDE}`

/** Whether the latitude and longitude name a place on the earth. */
export function isSiteLocation({ latitude, longitude }: LatLong): boolean {
  return Math.abs(latitude) <= MAXIMUM_LATITUDE && Math.abs(longitude) <= MAXIMUM_LONGITUDE
}

export function requireSiteLocation(latLong: LatLong): void {
  requireRule(isSiteLocation(latLong), 'site/location', SITE_LOCATION_MESSAGE)
}

export function requireNorthBearing(northBearing: number): void {
  requireRule(
    Number.isFinite(northBearing),
    'site/location',
    'The north bearing must be a number of degrees',
  )
}
