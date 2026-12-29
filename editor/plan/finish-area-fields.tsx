import { useState } from 'react'
import type { FinishRegion, HeightRef, UnitPreferences, WallFaceId } from '../../core'
import type { Band } from '../paint/finish-area-shapes'
import { FinishAreaParts, type FinishAreaPartsProps } from './finish-area-parts'
import { FinishAreaWalls, type NamedWall } from './finish-area-walls'
import { MeasureField } from './measure-field'
import { measuredFrom } from './measured-from'
import { NameField } from './name-field'
import type { LiveEntryEdit } from './use-live-entry'

export interface FinishAreaFieldsProps extends Pick<
  FinishAreaPartsProps,
  'problems' | 'shapes' | 'startFace' | 'focusAfterChange'
> {
  region: FinishRegion
  /** The walls of the scope in order. */
  walls: readonly NamedWall[]
  preferences: UnitPreferences
  /** What a height from the bottom and from the top of the scope reads as. */
  words: { bottom: string; top: string }
  /** The height of the scope. Without it, a height that is measured from elsewhere keeps its number
   *  and not its place. */
  scopeHeightMm?: number | undefined
  /** Ends the change that `onUpdate` opened, for an owner that records a typed height as one undo
   *  step. Without it, each update stands. */
  edit?: LiveEntryEdit
  onUpdate: (id: string, changes: Partial<Pick<FinishRegion, 'name' | 'parts'>>) => void
  /** The pointer or the focus is on a wall of the list, or has left it. */
  onPointAtWall: (face: WallFaceId | null) => void
}

interface HeightFieldProps extends Pick<
  FinishAreaFieldsProps,
  'preferences' | 'words' | 'scopeHeightMm'
> {
  label: string
  height: HeightRef
  edit: LiveEntryEdit
  /** Takes a value while it is typed. */
  onType: (height: HeightRef) => void
  onChange: (height: HeightRef) => void
}

function HeightField({ height, words, scopeHeightMm, ...field }: HeightFieldProps) {
  return (
    <MeasureField
      {...field}
      measure={height}
      origins={[
        { value: 'bottom', label: words.bottom },
        { value: 'top', label: words.top },
        { value: 'center', label: 'from the middle' },
      ]}
      remeasured={(from, measure) =>
        scopeHeightMm === undefined
          ? { from, mm: measure.mm }
          : measuredFrom(from, measure, { nearEnd: 'bottom', lengthMm: scopeHeightMm })
      }
    />
  )
}

const ENDS_NOTHING: LiveEntryEdit = {
  commit: () => ({ status: 'unchanged' }),
  cancel: () => {},
}

const BAND_EDGES = [
  { edge: 'bottom', label: 'From' },
  { edge: 'top', label: 'To' },
] as const

interface BandFieldsProps extends Pick<
  FinishAreaFieldsProps,
  'walls' | 'preferences' | 'words' | 'scopeHeightMm' | 'onPointAtWall'
> {
  band: Band
  edit: LiveEntryEdit
  onType: (changes: Partial<Band>) => void
  onChange: (changes: Partial<Band>) => void
}

function BandFields({ band, walls, onType, onChange, onPointAtWall, ...heights }: BandFieldsProps) {
  return (
    <>
      {BAND_EDGES.map(({ edge, label }) => (
        <HeightField
          {...heights}
          key={edge}
          label={label}
          height={band[edge]}
          onType={(height) => onType({ [edge]: height })}
          onChange={(height) => onChange({ [edge]: height })}
        />
      ))}
      <FinishAreaWalls
        run={band.run}
        walls={walls}
        preferences={heights.preferences}
        edit={heights.edit}
        onType={(run) => onType({ run })}
        onChange={(run) => onChange({ run })}
        onPointAtWall={onPointAtWall}
      />
    </>
  )
}

interface PartFieldsProps extends Omit<FinishAreaFieldsProps, 'edit' | 'onUpdate'> {
  edit: LiveEntryEdit
  /** Takes the parts while a length of one is typed. */
  onType: (parts: FinishRegion['parts']) => void
  onChange: (parts: FinishRegion['parts']) => void
}

/** The parts of an area, and the heights and the walls of the chosen one. */
function PartFields({
  region,
  problems,
  shapes,
  startFace,
  focusAfterChange,
  onType,
  onChange,
  ...fields
}: PartFieldsProps) {
  const { parts } = region
  const [lastChosen, setLastChosen] = useState(0)
  // An undo can take the chosen part away.
  const chosen = Math.min(lastChosen, parts.length - 1)
  const part = parts[chosen]
  const withBand = (band: Band): FinishRegion['parts'] =>
    parts.map((other) => (other === part ? band : other))
  return (
    <>
      <FinishAreaParts
        {...{ region, chosen, problems, shapes, startFace, focusAfterChange, onChange }}
        walls={fields.walls}
        onChoose={setLastChosen}
      />
      {part?.kind === 'band' && (
        <BandFields
          {...fields}
          key={chosen}
          band={part}
          onType={(changes) => onType(withBand({ ...part, ...changes }))}
          onChange={(changes) => onChange(withBand({ ...part, ...changes }))}
        />
      )}
    </>
  )
}

/** The name of an area and the fields of its parts. */
export function FinishAreaFields({
  region,
  edit = ENDS_NOTHING,
  onUpdate,
  ...fields
}: FinishAreaFieldsProps) {
  const { id, name = '' } = region
  const update = (changes: Parameters<typeof onUpdate>[1]): void => {
    onUpdate(id, changes)
    edit.commit()
  }
  return (
    <>
      <NameField
        inputId={`finish-area-name-${id}`}
        name={name}
        onCommit={(typed) => update({ name: typed })}
      />
      <PartFields
        {...{ ...fields, region, edit }}
        onType={(parts) => onUpdate(id, { parts })}
        onChange={(parts) => update({ parts })}
      />
    </>
  )
}
