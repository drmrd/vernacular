import {
  builtinGutterLiners,
  getEntry,
  preferencesForUnits,
  type GutterLiner,
  type RoofGutter,
  type UnitSystem,
} from '../../../core'
import { Field, UnknownOption } from '../../design-system'
import { LiveLengthField } from '../../plan/length-field'
import type { CommitOutcome } from '../../plan/rejection-message'
import type { ApplyCommand } from '../../plan/use-live-edit'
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
        <UnknownOption value={liner} known={getEntry(builtinGutterLiners, liner) !== undefined} />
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
  /** Changes a size through `apply`, the live edit of its field. A liner is dispatched. */
  onChange: (changes: Partial<RoofGutter>, apply?: ApplyCommand) => CommitOutcome
}

export function GutterFields({ idSuffix, labels, gutter, units, onChange }: GutterFieldsProps) {
  const preferences = preferencesForUnits(units)
  return (
    <>
      <LiveLengthField
        inputId={`roof-gutter-width-${idSuffix}`}
        label={labels.width}
        valueMm={gutter.width}
        preferences={preferences}
        onApplyMm={(width, apply) => onChange({ width }, apply)}
      />
      <LiveLengthField
        inputId={`roof-gutter-depth-${idSuffix}`}
        label={labels.depth}
        valueMm={gutter.depth}
        preferences={preferences}
        onApplyMm={(depth, apply) => onChange({ depth }, apply)}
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
  /** Ends the id of each field: the id of the roof or of the porch. */
  ownerId: string
  eaves: readonly GutteredEave[]
  units: UnitSystem
  onChange: (gutters: Record<string, RoofGutter>, apply?: ApplyCommand) => CommitOutcome
}

/** Edits every gutter of a roof or a porch at once, while they are all the same. */
export function SharedGutterFields({ ownerId, eaves, units, onChange }: SharedGutterFieldsProps) {
  if (eaves.length === 0) return null
  const gutter = sharedGutter(eaves)
  if (gutter === undefined) return <p className="ds-field__hint">{GUTTERS_DIFFER}</p>
  const changeEach = (changes: Partial<RoofGutter>, apply?: ApplyCommand) =>
    onChange(Object.fromEntries(eaves.map(({ id }) => [id, { ...gutter, ...changes }])), apply)
  return (
    <GutterFields
      idSuffix={ownerId}
      labels={SHARED_LABELS}
      gutter={gutter}
      units={units}
      onChange={changeEach}
    />
  )
}
