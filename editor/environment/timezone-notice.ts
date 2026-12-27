import { timezoneOf, type Site } from '../../core'

// Shown when the site has coordinates but no timezone; solar time is then
// estimated from the longitude alone, which is close but not exact.
const MISSING_TIMEZONE_NOTICE =
  'The site has no timezone, so solar time is estimated from its longitude. Set the timezone in the Site panel for exact sun angles.'

function unknownTimezoneNotice(name: string): string {
  return `The timezone "${name}" is not known, so solar time is estimated from the longitude of the site. Set the timezone in the Site panel for exact sun angles.`
}

/** What the panel says when it estimates solar time, or null when the timezone is known. */
export function timezoneNoticeOf(site: Site | undefined): string | null {
  const timezone = timezoneOf(site)
  if (timezone.status === 'known') return null
  return timezone.status === 'none' ? MISSING_TIMEZONE_NOTICE : unknownTimezoneNotice(timezone.name)
}
