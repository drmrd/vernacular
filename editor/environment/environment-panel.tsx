import { useId, type ChangeEvent, type ReactElement } from 'react'
import type { EnvironmentState, ObservationInstant, Site, ViewStyle } from '../../core'
import {
  MINUTES_PER_DAY,
  daylightSampleOf,
  formatObservationDateTime,
  formatObservationTime,
  isObservationInstantIso,
  observationInstantToIso,
  parseObservationInstant,
} from '../../core'
import { Field, Segmented, Stack, type SegmentedOption } from '../design-system'
import { DraftingNotice } from './drafting-notice'

const VIEW_STYLES: readonly ViewStyle[] = ['daylight', 'drafting']

// The last addressable minute of a civil day (`MINUTES_PER_DAY` is the exclusive bound).
const LAST_MINUTE_OF_DAY = MINUTES_PER_DAY - 1
const TIME_OF_DAY_MIN = 0

const CLOUD_COVER_MIN = 0
const CLOUD_COVER_MAX = 1
const CLOUD_COVER_STEP = 0.05
const PERCENT = 100

const VIEW_STYLE_LABELS: Record<ViewStyle, string> = {
  daylight: 'Daylight',
  drafting: 'Drafting',
}

const VIEW_STYLE_OPTIONS: SegmentedOption[] = VIEW_STYLES.map((value) => ({
  value,
  label: VIEW_STYLE_LABELS[value],
}))

function isViewStyle(value: string): value is ViewStyle {
  return (VIEW_STYLES as readonly string[]).includes(value)
}

// Shown in the daylight style while `daylightSampleOf(site)` is not 'none', that is, when the
// site has no location. Without a location the sun is computed for a sample place. With no
// north bearing either, north is implied so that the front faces due south. In both cases
// the sun angles are a sample, not the site's own.
const SAMPLE_DAYLIGHT_NOTICE =
  'Sample daylight. Set the location and north in the Site panel for true sun angles.'

// Shown when the site has coordinates but no timezone; solar time is then
// estimated from the longitude alone, which is close but not exact.
const MISSING_TIMEZONE_NOTICE =
  'The site has no timezone, so solar time is estimated from its longitude. Set the timezone in the Site panel for exact sun angles.'

export interface EnvironmentPanelProps {
  site: Site | undefined
  environment: EnvironmentState
  onEnvironmentChange: (next: EnvironmentState) => void
}

interface ObservationControlProps {
  observedAt: ObservationInstant
  onObservationChange: (instant: ObservationInstant) => void
  /** True in the drafting style, where the even light ignores the observation instant. */
  unavailable: boolean
  /** The id of the notice that says why the control is unavailable. */
  noticeId: string
}

function LocationReadout({ site }: { site: Site | undefined }): ReactElement {
  const latLong = site?.latLong
  if (latLong === undefined) {
    return <p>Location: not set</p>
  }
  const zone = site?.timezone === undefined ? '' : `, timezone ${site.timezone}`
  return (
    <p>
      Latitude {latLong.latitude}, longitude {latLong.longitude}
      {zone}
    </p>
  )
}

function EnvironmentNotices({
  style,
  site,
  draftingNoticeId,
}: {
  style: ViewStyle
  site: Site | undefined
  draftingNoticeId: string
}): ReactElement | null {
  if (style !== 'daylight') {
    return <DraftingNotice id={draftingNoticeId} />
  }
  if (daylightSampleOf(site) !== 'none') {
    return (
      <p role="status" aria-live="polite">
        {SAMPLE_DAYLIGHT_NOTICE}
      </p>
    )
  }
  if (site?.latLong !== undefined && site.timezone === undefined) {
    return (
      <p role="status" aria-live="polite">
        {MISSING_TIMEZONE_NOTICE}
      </p>
    )
  }
  return null
}

const OBSERVATION_DATE_TIME_INPUT_ID = 'environment-observation-date-time'
const TIME_OF_DAY_INPUT_ID = 'environment-time-of-day'
const CLOUD_COVER_INPUT_ID = 'environment-cloud-cover'

/**
 * The observation date/time scrubber. This guards the parse boundary against both a
 * cleared `datetime-local` input (which reports an empty string) and the arbitrary
 * strings a text-fallback input can emit in browsers without native `datetime-local`
 * support; neither is a real instant, so the change is swallowed rather than parsed
 * into a garbage `ObservationInstant`.
 */
function ObservationDateTimeControl({
  observedAt,
  onObservationChange,
  unavailable,
  noticeId,
}: ObservationControlProps): ReactElement {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.value
    if (!isObservationInstantIso(value)) return
    onObservationChange(parseObservationInstant(value))
  }
  return (
    <Field htmlFor={OBSERVATION_DATE_TIME_INPUT_ID} label="Observation date and time">
      <input
        id={OBSERVATION_DATE_TIME_INPUT_ID}
        type="datetime-local"
        value={observationInstantToIso(observedAt)}
        readOnly={unavailable}
        aria-disabled={unavailable || undefined}
        aria-describedby={unavailable ? noticeId : undefined}
        onChange={handleChange}
      />
      <output>{formatObservationDateTime(observedAt)}</output>
    </Field>
  )
}

/** The time-of-day slider: the same civil date, a different minute of it. */
function TimeOfDaySlider({
  observedAt,
  onObservationChange,
  unavailable,
  noticeId,
}: ObservationControlProps): ReactElement {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onObservationChange({ date: observedAt.date, minutesSinceMidnight: Number(event.target.value) })
  }
  return (
    <Field htmlFor={TIME_OF_DAY_INPUT_ID} label="Time of day">
      <input
        id={TIME_OF_DAY_INPUT_ID}
        type="range"
        min={TIME_OF_DAY_MIN}
        max={LAST_MINUTE_OF_DAY}
        value={observedAt.minutesSinceMidnight}
        aria-valuetext={formatObservationTime(observedAt)}
        aria-disabled={unavailable || undefined}
        aria-describedby={unavailable ? noticeId : undefined}
        onChange={handleChange}
      />
    </Field>
  )
}

interface CloudCoverDialProps {
  cloudCover: number
  onCloudCoverChange: (cloudCover: number) => void
  /** True in the drafting style, where the even light ignores the sky. */
  unavailable: boolean
  /** The id of the notice that says why the control is unavailable. */
  noticeId: string
}

/** The cloud-cover dial, with a live percentage readout announced through `aria-valuetext`. */
function CloudCoverDial({
  cloudCover,
  onCloudCoverChange,
  unavailable,
  noticeId,
}: CloudCoverDialProps): ReactElement {
  const percent = Math.round(cloudCover * PERCENT)
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onCloudCoverChange(Number(event.target.value))
  }
  return (
    <Field htmlFor={CLOUD_COVER_INPUT_ID} label="Cloud cover">
      <input
        id={CLOUD_COVER_INPUT_ID}
        type="range"
        min={CLOUD_COVER_MIN}
        max={CLOUD_COVER_MAX}
        step={CLOUD_COVER_STEP}
        value={cloudCover}
        aria-valuetext={`${percent}%`}
        aria-disabled={unavailable || undefined}
        aria-describedby={unavailable ? noticeId : undefined}
        onChange={handleChange}
      />
      <output>{percent}%</output>
    </Field>
  )
}

interface ColorCheckToggleProps {
  colorCheck: boolean
  onColorCheckChange: (colorCheck: boolean) => void
}

/**
 * The neutral color-check toggle: pressed renders every surface under the white-balanced
 * reference tint (`NEUTRAL_REFERENCE_WHITE`) instead of the sun and sky colors, mirroring
 * the toolbar's pressed-button idiom.
 */
function ColorCheckToggle({ colorCheck, onColorCheckChange }: ColorCheckToggleProps): ReactElement {
  return (
    <div>
      <button
        type="button"
        aria-pressed={colorCheck}
        onClick={() => onColorCheckChange(!colorCheck)}
      >
        Color check
      </button>
      <p>Renders the scene under a white-balanced reference light.</p>
    </div>
  )
}

interface EnvironmentPanelControlsProps {
  environment: EnvironmentState
  onEnvironmentChange: (next: EnvironmentState) => void
  draftingNoticeId: string
}

/**
 * The observation and cloud-cover controls. They go inert in the drafting style, where the
 * drafting light throws their values away, and their changes are swallowed here, in one place.
 */
function SunControls({
  environment,
  onEnvironmentChange,
  draftingNoticeId,
}: EnvironmentPanelControlsProps): ReactElement {
  const sunControlsInert = environment.style !== 'daylight'
  const handleObservationChange = (observedAt: ObservationInstant) => {
    if (sunControlsInert) return
    onEnvironmentChange({ ...environment, observedAt })
  }
  const handleCloudCoverChange = (cloudCover: number) => {
    if (sunControlsInert) return
    onEnvironmentChange({ ...environment, cloudCover })
  }
  return (
    <>
      <ObservationDateTimeControl
        observedAt={environment.observedAt}
        onObservationChange={handleObservationChange}
        unavailable={sunControlsInert}
        noticeId={draftingNoticeId}
      />
      <TimeOfDaySlider
        observedAt={environment.observedAt}
        onObservationChange={handleObservationChange}
        unavailable={sunControlsInert}
        noticeId={draftingNoticeId}
      />
      <CloudCoverDial
        cloudCover={environment.cloudCover}
        onCloudCoverChange={handleCloudCoverChange}
        unavailable={sunControlsInert}
        noticeId={draftingNoticeId}
      />
    </>
  )
}

/**
 * The sun, cloud-cover, and color-check controls, grouped so `EnvironmentPanel` stays a thin
 * composition of panel sections. The color check stays live for now; it changes nothing in
 * drafting, where the operator is already Neutral.
 */
function EnvironmentPanelControls(props: EnvironmentPanelControlsProps): ReactElement {
  const { environment, onEnvironmentChange } = props
  const handleColorCheckChange = (colorCheck: boolean) => {
    onEnvironmentChange({ ...environment, colorCheck })
  }
  return (
    <>
      <SunControls {...props} />
      <ColorCheckToggle
        colorCheck={environment.colorCheck}
        onColorCheckChange={handleColorCheckChange}
      />
    </>
  )
}

export function EnvironmentPanel({
  site,
  environment,
  onEnvironmentChange,
}: EnvironmentPanelProps): ReactElement {
  const draftingNoticeId = useId()
  const handleStyleSelect = (value: string) => {
    if (isViewStyle(value)) onEnvironmentChange({ ...environment, style: value })
  }
  return (
    <Stack>
      <Segmented
        label="View style"
        options={VIEW_STYLE_OPTIONS}
        value={environment.style}
        onSelect={handleStyleSelect}
      />
      <LocationReadout site={site} />
      <EnvironmentNotices
        style={environment.style}
        site={site}
        draftingNoticeId={draftingNoticeId}
      />
      <EnvironmentPanelControls
        environment={environment}
        onEnvironmentChange={onEnvironmentChange}
        draftingNoticeId={draftingNoticeId}
      />
    </Stack>
  )
}
