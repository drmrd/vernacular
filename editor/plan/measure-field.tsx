import { useId } from 'react'
import type { UnitPreferences } from '../../core'
import { CLADDING_FIELD_UNITS } from '../paint/cladding-field-units'
import { LengthField } from './length-field'
import type { LiveEntryEdit } from './use-live-entry'

interface Measure<From extends string> {
  from: From
  mm: number
}

interface MeasureFieldProps<From extends string> {
  label: string
  measure: Measure<From>
  /** The places that the length can be measured from. */
  origins: readonly { value: From; label: string }[]
  preferences: UnitPreferences
  edit: LiveEntryEdit
  /** The length between the two ends that it can be measured from. */
  extentMm?: number | undefined
  /** What the measure becomes when it is taken from elsewhere. */
  remeasured: (from: From, measure: Measure<From>, extentMm: number | undefined) => Measure<From>
  /** Takes a length while it is typed. */
  onType: (measure: Measure<From>) => void
  onChange: (measure: Measure<From>) => void
}

/** A length and the place that it is measured from. */
export function MeasureField<From extends string>({
  label,
  measure,
  origins,
  preferences,
  edit,
  extentMm,
  remeasured,
  onType,
  onChange,
}: MeasureFieldProps<From>) {
  const inputId = useId()
  return (
    <div className="finish-areas__measure">
      <LengthField
        inputId={inputId}
        label={label}
        valueMm={measure.mm}
        preferences={preferences}
        startUnits={CLADDING_FIELD_UNITS}
        liveEdit={edit}
        onCommitMm={(mm) => onType({ ...measure, mm })}
      />
      <select
        className="ds-field__control"
        aria-label={label}
        value={measure.from}
        onChange={({ target }) => onChange(remeasured(target.value as From, measure, extentMm))}
      >
        {origins.map(({ value, label: origin }) => (
          <option key={value} value={value}>
            {origin}
          </option>
        ))}
      </select>
    </div>
  )
}
