import type { ReactElement } from 'react'
import {
  builtinPeriods,
  getEntry,
  isDatedPeriod,
  periodLabel,
  periodName,
  UNSET_PERIOD,
  type PeriodId,
} from '../../core'
import { Field } from '../design-system'

export interface PeriodFieldProps {
  inputId: string
  label: string
  /** The stored period. A period that the registry does not list shows as it is stored. */
  period: PeriodId
  hint?: string
  onPick: (period: PeriodId) => void
}

export interface PeriodOverrideFieldProps {
  inputId: string
  label: string
  /** The period stored at this level, or undefined while it inherits. */
  override: PeriodId | undefined
  /** The period that applies at this level while it has none of its own. */
  inherited: PeriodId
  onPick: (period: PeriodId | undefined) => void
}

/** The value of the option that stores no period of its own. */
const INHERIT_VALUE = ''

interface PeriodOption {
  value: PeriodId
  text: string
}

interface PeriodSelectProps extends PeriodFieldProps {
  leadingOptions: readonly PeriodOption[]
}

function periodOption(period: PeriodId): PeriodOption {
  return { value: period, text: periodLabel(period) }
}

function storedOption(period: PeriodId): PeriodOption {
  const listed = getEntry(builtinPeriods, period) !== undefined
  return { value: period, text: listed ? periodName(period) : `${periodName(period)} (not listed)` }
}

/** The leading options, then the dated periods, then the stored value if neither offers it. */
function PeriodSelect({
  inputId,
  label,
  period,
  hint,
  onPick,
  leadingOptions,
}: PeriodSelectProps): ReactElement {
  const offered = [
    ...leadingOptions,
    ...Object.keys(builtinPeriods.entries).filter(isDatedPeriod).map(periodOption),
  ]
  const options = offered.some((option) => option.value === period)
    ? offered
    : [...offered, storedOption(period)]

  return (
    <Field htmlFor={inputId} label={label} hint={hint}>
      <select id={inputId} value={period} onChange={(event) => onPick(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.text}
          </option>
        ))}
      </select>
    </Field>
  )
}

export function PeriodField(props: PeriodFieldProps): ReactElement {
  return <PeriodSelect {...props} leadingOptions={[periodOption(UNSET_PERIOD)]} />
}

export function PeriodOverrideField({
  override,
  inherited,
  onPick,
  ...field
}: PeriodOverrideFieldProps): ReactElement {
  return (
    <PeriodSelect
      {...field}
      period={override ?? INHERIT_VALUE}
      onPick={(value) => onPick(value === INHERIT_VALUE ? undefined : value)}
      leadingOptions={[{ value: INHERIT_VALUE, text: `Inherit (${periodName(inherited)})` }]}
    />
  )
}
