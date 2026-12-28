import type { ReactElement } from 'react'

export interface UnknownOptionProps {
  value: string
  known: boolean
  label?: string | undefined
}

/** An option for a stored value that a list does not hold: `label`, or "Unknown (<value>)". Nothing when `known`. */
export function UnknownOption({
  value,
  known,
  label = `Unknown (${value})`,
}: UnknownOptionProps): ReactElement | null {
  return known ? null : <option value={value}>{label}</option>
}
