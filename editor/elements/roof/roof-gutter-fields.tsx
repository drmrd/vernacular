import {
  builtinGutterLiners,
  preferencesForUnits,
  type GutterLiner,
  type RoofGutter,
  type UnitSystem,
} from '../../../core'
import { Field } from '../../design-system'
import { LengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import { sharedGutter, type GutteredEave } from './guttered-eaves'

const GUTTERS_DIFFER = 'The gutters differ by side. Edit each one under "By side".'

interface LinerFieldProps {
  selectId: string
  label: string
  liner: GutterLiner
  onChange: (liner: GutterLiner) => void
}

function LinerField({ selectId, label, liner, onChange }: LinerFieldProps) {
  return (
    <Field htmlFor={selectId} label={label}>
      <select
        id={selectId}
        value={liner}
        onChange={(event) => onChange(event.target.value as GutterLiner)}
      >
        {Object.values(builtinGutterLiners.entries).map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </Field>
  )
}

/** The labels of the fields of one gutter. */
export interface GutterFieldLabels {
  width: string
  depth: string
  liner: string
}

const SHARED_LABELS: GutterFieldLabels = {
  width: 'Gutter width',
  depth: 'Gutter depth',
  liner: 'Liner',
}

interface GutterFieldsProps {
  /** Ends the id of each field, so it differs from the fields of another gutter. */
  idSuffix: string
  labels: GutterFieldLabels
  gutter: RoofGutter
  units: UnitSystem
  onChange: (changes: Partial<RoofGutter>) => CommitOutcome
}

export function GutterFields({ idSuffix, labels, gutter, units, onChange }: GutterFieldsProps) {
  const preferences = preferencesForUnits(units)
  return (
    <>
      <LengthField
        inputId={`roof-gutter-width-${idSuffix}`}
        label={labels.width}
        valueMm={gutter.width}
        preferences={preferences}
        onCommitMm={(width) => onChange({ width })}
      />
      <LengthField
        inputId={`roof-gutter-depth-${idSuffix}`}
        label={labels.depth}
        valueMm={gutter.depth}
        preferences={preferences}
        onCommitMm={(depth) => onChange({ depth })}
      />
      <LinerField
        selectId={`roof-gutter-liner-${idSuffix}`}
        label={labels.liner}
        liner={gutter.liner}
        onChange={(liner) => onChange({ liner })}
      />
    </>
  )
}

interface SharedGutterFieldsProps {
  roofId: string
  eaves: readonly GutteredEave[]
  units: UnitSystem
  onChange: (gutters: Record<string, RoofGutter>) => CommitOutcome
}

/** Edits every gutter of a roof at once, while they are all the same. */
export function SharedGutterFields({ roofId, eaves, units, onChange }: SharedGutterFieldsProps) {
  if (eaves.length === 0) return null
  const gutter = sharedGutter(eaves)
  if (gutter === undefined) return <p className="ds-field__hint">{GUTTERS_DIFFER}</p>
  const changeEach = (changes: Partial<RoofGutter>) =>
    onChange(Object.fromEntries(eaves.map(({ id }) => [id, { ...gutter, ...changes }])))
  return (
    <GutterFields
      idSuffix={roofId}
      labels={SHARED_LABELS}
      gutter={gutter}
      units={units}
      onChange={changeEach}
    />
  )
}
