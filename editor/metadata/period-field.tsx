import type { ChangeEvent, ReactElement } from 'react'
import {
  builtinPeriods,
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
    : [...offered, { value: period, text: `${periodName(period)} (not listed)` }]

  return (
    <Field htmlFor={inputId} label={label} hint={hint}>
      <select
        id={inputId}
        value={period}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onPick(event.target.value)}
      >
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
