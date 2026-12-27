import type { Site } from './site'

/** What the site says about its timezone. A name has no spaces around it and keeps its case. */
export type SiteTimezone =
  | { readonly status: 'none' }
  | { readonly status: 'known'; readonly name: string }
  | { readonly status: 'unknown'; readonly name: string }

/** Whether the computer can tell the time in the timezone. `Intl` throws for any other name. */
function isKnownTimezone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: name })
    return true
  } catch {
    return false
  }
}

/** The timezone of the site. An empty name, or one of spaces, is none. */
export function timezoneOf(site: Site | undefined): SiteTimezone {
  const name = site?.timezone?.trim() ?? ''
  if (name === '') return { status: 'none' }
  return { status: isKnownTimezone(name) ? 'known' : 'unknown', name }
}
