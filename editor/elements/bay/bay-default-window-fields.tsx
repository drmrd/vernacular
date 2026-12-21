import type { ReactElement } from 'react'
import type { Bay, BayChanges, BayGlazing, UnitPreferences } from '../../../core'
import { Button } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import { defaultGlazing } from './bay-default-glazing'
import { WindowTypeField } from './bay-facet-window-fields'

export interface BayDefaultWindowFieldsProps {
  bay: Bay
  preferences: UnitPreferences
  /** A refused change gives back its rejection, and the field shows the message of the rule. */
  onChange: (changes: BayChanges) => CommitOutcome
  /** A refused press leaves the bay as it was, and the inspector shows the message of the rule. */
  onPress: (changes: BayChanges) => void
  /** Gives every facet the default window, in one undo step. */
  onApplyToAll: () => void
}

/** The default window that new facets of a bay take, and the action that gives it to all. */
export function BayDefaultWindowFields(props: BayDefaultWindowFieldsProps): ReactElement {
  const { bay, preferences, onChange, onPress, onApplyToAll } = props
  const glazing = defaultGlazing(bay)
  const changeGlazing = (changes: Partial<BayGlazing>) =>
    onChange({ glazing: { ...glazing, ...changes } })
  const length = (name: string, label: string, valueMm: number) => ({
    inputId: `bay-default-${name}-${bay.id}`,
    label,
    valueMm,
    preferences,
  })
  return (
    <>
      <WindowTypeField
        inputId={`bay-default-window-type-${bay.id}`}
        label="Default window type"
        type={glazing.type}
        onChoose={(type) => onPress({ glazing: { ...glazing, type } })}
      />
      <LengthField
        {...length('window-height', 'Default window height', glazing.height)}
        onCommitMm={(height) => changeGlazing({ height })}
      />
      <LengthField
        {...length('sill-height', 'Default sill height', glazing.sillHeight)}
        onCommitMm={(sillHeight) => changeGlazing({ sillHeight })}
      />
      <LengthField
        {...length('jamb', 'Default jamb', glazing.jamb)}
        onCommitMm={(jamb) => changeGlazing({ jamb })}
      />
      <Button onClick={onApplyToAll}>Apply to all facets</Button>
    </>
  )
}
