import { useState, type ReactElement } from 'react'
import {
  assignSurfaceTreatment,
  builtinBrickSizes,
  DEFAULT_BRICK_SIZE,
  getEntry,
  inBrickSize,
  laidBrickOf,
  namedBrickSizeOf,
  surfaceKey,
  type BrickSize,
  type NamedBrickSize,
  type PatternFinish,
  type ProjectCommand,
  type SurfaceRef,
  type UnitPreferences,
} from '../../core'
import { Field } from '../design-system'
import { LiveLengthField } from '../plan/length-field'
import { CLADDING_FIELD_UNITS } from './cladding-field-units'
import { CladdingSizeField } from './cladding-size-field'

const CUSTOM_SIZE_ID = 'custom'
const CUSTOM_SIZE_NOTE = 'The lengths below. Measure a few bricks and ten courses of the wall.'

interface BrickSizeOptionsProps {
  label: string
  group: NamedBrickSize['group']
}

function BrickSizeOptions({ label, group }: BrickSizeOptionsProps): ReactElement {
  const sizes = Object.values(builtinBrickSizes.entries).filter((size) => size.group === group)
  return (
    <optgroup label={label}>
      {sizes.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </optgroup>
  )
}

interface BrickSizeListProps {
  inputId: string
  /** The listed size of the surface. Absent for a typed size. */
  size: NamedBrickSize | undefined
  onChoose: (size: NamedBrickSize) => void
}

function BrickSizeList({ inputId, size, onChoose }: BrickSizeListProps): ReactElement {
  function chooseById(id: string): void {
    const chosen = getEntry(builtinBrickSizes, id)
    if (chosen) onChoose(chosen)
  }

  return (
    <Field
      htmlFor={inputId}
      label="Brick size"
      hint={size?.note ?? CUSTOM_SIZE_NOTE}
      hintRole="status"
    >
      <select
        id={inputId}
        value={size?.id ?? CUSTOM_SIZE_ID}
        onChange={(event) => chooseById(event.target.value)}
      >
        {size === undefined && (
          <option value={CUSTOM_SIZE_ID} disabled>
            Custom size
          </option>
        )}
        <BrickSizeOptions label="Sizes made today" group="made-today" />
        <BrickSizeOptions label="Older sizes" group="older" />
      </select>
    </Field>
  )
}

type BrickLengthsProps = Omit<BrickSizeFieldsProps, 'dispatch'>

function BrickLengths({ surface, treatment, preferences }: BrickLengthsProps): ReactElement {
  const key = surfaceKey(surface)
  const { brick } = laidBrickOf(treatment) ?? DEFAULT_BRICK_SIZE
  const shared = { preferences, startUnits: CLADDING_FIELD_UNITS }
  const withBrick = (change: Partial<BrickSize>): ProjectCommand =>
    assignSurfaceTreatment(surface, { ...treatment, brick: { ...brick, ...change } })
  return (
    <>
      <LiveLengthField
        {...shared}
        inputId={`brick-length-${key}`}
        label="Brick length"
        valueMm={brick.length}
        onApplyMm={(length, apply) => apply(withBrick({ length }))}
      />
      <CladdingSizeField
        surface={surface}
        treatment={treatment}
        label="Course height"
        preferences={preferences}
      />
      <LiveLengthField
        {...shared}
        inputId={`joint-width-${key}`}
        label="Joint width"
        valueMm={brick.joint}
        onApplyMm={(joint, apply) => apply(withBrick({ joint }))}
      />
    </>
  )
}

export interface BrickSizeFieldsProps {
  surface: SurfaceRef
  treatment: PatternFinish
  preferences: UnitPreferences
  dispatch: (command: ProjectCommand) => void
}

/** The size of the bricks of a bond, chosen from the list or typed as three lengths. */
export function BrickSizeFields({
  surface,
  treatment,
  preferences,
  dispatch,
}: BrickSizeFieldsProps): ReactElement {
  const [choiceCount, setChoiceCount] = useState(0)
  const key = surfaceKey(surface)

  function chooseSize(size: NamedBrickSize): void {
    dispatch(assignSurfaceTreatment(surface, inBrickSize(treatment, size)))
    setChoiceCount((count) => count + 1)
  }

  return (
    <>
      <BrickSizeList
        inputId={`brick-size-${key}`}
        size={namedBrickSizeOf(treatment)}
        onChoose={chooseSize}
      />
      {/* A live field keeps a refused text until its stored value changes, so each choice in the
          list gets new fields. A typed length keeps them, and with them the focus. */}
      <BrickLengths
        key={`${key} ${treatment.patternId} ${choiceCount}`}
        surface={surface}
        treatment={treatment}
        preferences={preferences}
      />
    </>
  )
}
