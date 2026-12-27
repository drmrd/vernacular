import { useId, useState } from 'react'
import {
  preferencesForUnits,
  clearSiteGradeElevation,
  isSiteLocation,
  resolveGradeElevation,
  setSiteGradeElevation,
  setSiteLocation,
  setSiteNorthBearing,
  setSiteTimezone,
  SITE_LOCATION_MESSAGE,
  type ProjectCommand,
  type Site,
  type UnitSystem,
} from '../../core'
import { Stack } from '../design-system'
import { useErrorUntilFollow } from '../elements/use-error-until-follow'
import { useFollowingText } from '../elements/use-following-text'
import { AngleField } from '../plan/angle-field'
import { LengthField } from '../plan/length-field'
import { commitRefusal, type CommitOutcome } from '../plan/rejection-message'
import { COORDINATE_HINT, parseCoordinate } from './coordinate-entry'
import { SiteTextField } from './site-text-field'

export interface SiteEditorProps {
  site: Site
  units: UnitSystem
  dispatch: (command: ProjectCommand) => CommitOutcome
}

type SiteFieldProps = Pick<SiteEditorProps, 'site' | 'dispatch'>

/** The text of one coordinate, the degrees that it stands for, and the hint of a refused text. */
function useCoordinateDraft(stored: number | undefined) {
  const shown = stored === undefined ? '' : String(stored)
  const { followCount, ...draft } = useFollowingText(shown)
  const [error, setError] = useErrorUntilFollow(followCount)
  // The stored number stands while its own text is shown: a tiny one is written with an exponent,
  // which a typed coordinate cannot have.
  const showsStored = draft.text === shown
  const degrees = showsStored ? stored : parseCoordinate(draft.text)
  const endEdit = () => {
    draft.settleOn(shown)
    setError(null)
  }
  const shownError = degrees === undefined ? error : null
  return { ...draft, showsStored, degrees, error: shownError, setError, endEdit }
}

type CoordinateDraft = ReturnType<typeof useCoordinateDraft>

function LocationRefusal({ message }: { message: string }) {
  return (
    <p className="ds-field__hint" role="alert">
      {message}
    </p>
  )
}

/**
 * Latitude and longitude are one value of the site, so they are sent together, once both can be
 * read. Until then the edits stay pending, and leaving either field judges its text again. Typing
 * both back to their stored text ends the edits. Escape gives its own field the stored text back
 * and clears the refusal of the pair. An edit of the other field stays pending, but a field that
 * shows its stored text has none, so its hint goes too.
 */
function useLocationEntry({ site, dispatch }: SiteFieldProps) {
  const latitude = useCoordinateDraft(site.latLong?.latitude)
  const longitude = useCoordinateDraft(site.latLong?.longitude)
  const [refusal, setRefusal] = useState<string | null>(null)

  const commit = (field: CoordinateDraft) => {
    if (!latitude.edited && !longitude.edited) return
    setRefusal(null)
    if (latitude.showsStored && longitude.showsStored) {
      latitude.endEdit()
      longitude.endEdit()
      return
    }
    field.setError(field.degrees === undefined ? COORDINATE_HINT : null)
    if (latitude.degrees === undefined || longitude.degrees === undefined) return
    const location = { latitude: latitude.degrees, longitude: longitude.degrees }
    if (!isSiteLocation(location, site.latLong)) {
      setRefusal(SITE_LOCATION_MESSAGE)
      return
    }
    latitude.settleOn(String(location.latitude))
    longitude.settleOn(String(location.longitude))
    dispatch(setSiteLocation(location))
  }
  const fieldProps = (field: CoordinateDraft, other: CoordinateDraft) => ({
    text: field.text,
    error: field.error,
    onType: field.typeText,
    onCommit: () => commit(field),
    onEscape: () => {
      field.endEdit()
      if (other.showsStored) other.endEdit()
      setRefusal(null)
    },
  })

  return {
    latitude: fieldProps(latitude, longitude),
    longitude: fieldProps(longitude, latitude),
    refusal,
  }
}

function LocationFields(props: SiteFieldProps) {
  const { latitude, longitude, refusal } = useLocationEntry(props)
  return (
    <>
      <SiteTextField label="Latitude" {...latitude} />
      <SiteTextField label="Longitude" {...longitude} />
      {refusal !== null ? <LocationRefusal message={refusal} /> : null}
    </>
  )
}

function NorthBearingField({ site, dispatch }: SiteFieldProps) {
  return (
    <AngleField
      inputId={useId()}
      label="North bearing (degrees)"
      rotation={site.northBearing ?? 0}
      onCommit={(rotation) => dispatch(setSiteNorthBearing(rotation))}
    />
  )
}

/** A refused name stays in the field as an edit, so the next change of the site does not replace it. */
function TimezoneField({ site, dispatch }: SiteFieldProps) {
  const stored = site.timezone ?? ''
  const { text, edited, typeText, settleOn } = useFollowingText(stored)
  const [error, setError] = useState<string | null>(null)
  const commit = () => {
    if (!edited) return
    const name = text.trim()
    const refusal = name === stored ? null : commitRefusal(() => dispatch(setSiteTimezone(name)))
    setError(refusal)
    if (refusal === null) settleOn(name)
  }
  return (
    <SiteTextField
      label="Timezone"
      text={text}
      error={error}
      onType={typeText}
      onCommit={commit}
      onEscape={() => {
        settleOn(stored)
        setError(null)
      }}
    />
  )
}

function GroundLevelField({ site, units, dispatch }: SiteEditorProps) {
  const id = useId()
  return (
    <LengthField
      inputId={id}
      label="Ground level"
      valueMm={resolveGradeElevation(site)}
      preferences={preferencesForUnits(units)}
      notice="Measured from the level of floor zero. Below it is negative."
      onCommitMm={(mm) => dispatch(setSiteGradeElevation(mm))}
      onClear={() => dispatch(clearSiteGradeElevation())}
    />
  )
}

export function SiteEditor({ site, units, dispatch }: SiteEditorProps) {
  return (
    <Stack>
      <LocationFields site={site} dispatch={dispatch} />
      <NorthBearingField site={site} dispatch={dispatch} />
      <TimezoneField site={site} dispatch={dispatch} />
      <GroundLevelField site={site} units={units} dispatch={dispatch} />
    </Stack>
  )
}
