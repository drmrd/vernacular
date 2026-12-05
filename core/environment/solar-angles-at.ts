import type { DaylightSite } from './daylight-site'
import type { ObservationInstant } from './observation-time'
import { solarPosition, type SolarAngles } from './solar-position'

/** The sun's angles at the daylight site at the given instant. */
export function solarAnglesAt(
  daylightSite: DaylightSite,
  observedAt: ObservationInstant,
): SolarAngles {
  return solarPosition({
    latitude: daylightSite.latLong.latitude,
    longitude: daylightSite.latLong.longitude,
    observedAt,
    utcOffsetMinutes: daylightSite.utcOffsetMinutes,
  })
}
