import { useId } from 'react'
import type { UnitPreferences } from '../../core'
import { CLADDING_FIELD_UNITS } from '../paint/cladding-field-units'
import { LengthField } from './length-field'
import type { LiveEntryEdit } from './use-live-entry'

export interface Measure<From extends string> {
  from: From
  mm: number
}

interface Origin<From extends string> {
  value: From
  /** What the choice of it reads as. */
  label: string
  /** What the label of the field calls it. Absent, that is what the choice reads as. */
  nameInLabel?: string
}

export interface MeasureFieldProps<From extends string> {
  label: string
  /** Adds the place that the length is measured from to the label. */
  namesOrigin?: boolean
  measure: Measure<From>
  /** The places that the length can be measured from. */
  origins: readonly Origin<From>[]
  preferences: UnitPreferences
  edit: LiveEntryEdit
  /** What the measure becomes when it is taken from elsewhere. */
  remeasured: (from: From, measure: Measure<From>) => Measure<From>
  /** Takes a length while it is typed. */
  onType: (measure: Measure<From>) => void
  onChange: (measure: Measure<From>) => void
}

/** A length and the place that it is measured from. */
export function MeasureField<From extends string>({
  label,
  namesOrigin = false,
  measure,
  origins,
  preferences,
  edit,
  remeasured,
  onType,
  onChange,
}: MeasureFieldProps<From>) {
  const inputId = useId()
  const origin = origins.find(({ value }) => value === measure.from)
  const name = namesOrigin ? `${label}, ${origin?.nameInLabel ?? origin?.label}` : label
  return (
    <div className="finish-areas__measure">
      <LengthField
        inputId={inputId}
        label={name}
        valueMm={measure.mm}
        preferences={preferences}
        startUnits={CLADDING_FIELD_UNITS}
        liveEdit={edit}
        onCommitMm={(mm) => onType({ ...measure, mm })}
      />
      <select
        className="ds-field__control"
        aria-label={name}
        value={measure.from}
        onChange={({ target }) => onChange(remeasured(target.value as From, measure))}
      >
        {origins.map(({ value, label: words }) => (
          <option key={value} value={value}>
            {words}
          </option>
        ))}
      </select>
    </div>
  )
}
