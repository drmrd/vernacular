import { useState, type KeyboardEvent, type ReactElement } from 'react'
import {
  DEFAULT_IMPERIAL_PREFERENCES,
  DEFAULT_METRIC_PREFERENCES,
  resizeFurniture,
  rotateFurniture,
  setFurnitureElevation,
  setFurnitureHeight,
  setFurnitureName,
  type Command,
  type FurnitureFootprint,
  type FurnitureInstance,
  type UnitPreferences,
  type UnitSystem,
} from '../../core'
import { Field, isComposingKey, Stack } from '../design-system'
import { AngleField } from './angle-field'
import { LengthField } from './length-field'

const PREFERENCES_BY_UNITS: Record<UnitSystem, UnitPreferences> = {
  metric: DEFAULT_METRIC_PREFERENCES,
  imperial: DEFAULT_IMPERIAL_PREFERENCES,
}

interface NameFieldProps {
  inputId: string
  name: string
  onCommit: (name: string) => void
}

function NameField({ inputId, name, onCommit }: NameFieldProps): ReactElement {
  const [text, setText] = useState(name)

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key === 'Enter' && !isComposingKey(event)) {
      onCommit(text)
    }
  }

  return (
    <Field htmlFor={inputId} label="Name">
      <input
        id={inputId}
        type="text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => onCommit(text)}
      />
    </Field>
  )
}

export interface FurnitureInspectorProps {
  floorId: string
  furniture: FurnitureInstance
  units: UnitSystem
  dispatch: (command: Command) => void
}

interface FootprintFieldsProps {
  furniture: FurnitureInstance
  preferences: UnitPreferences
  onResize: (footprint: FurnitureFootprint) => void
}

function FootprintFields({ furniture, preferences, onResize }: FootprintFieldsProps): ReactElement {
  return (
    <>
      <LengthField
        inputId={`furniture-width-${furniture.id}`}
        label="Width"
        valueMm={furniture.footprint.width}
        preferences={preferences}
        onCommitMm={(mm) => onResize({ ...furniture.footprint, width: mm })}
      />
      <LengthField
        inputId={`furniture-depth-${furniture.id}`}
        label="Depth"
        valueMm={furniture.footprint.depth}
        preferences={preferences}
        onCommitMm={(mm) => onResize({ ...furniture.footprint, depth: mm })}
      />
    </>
  )
}

interface VerticalFieldsProps {
  furniture: FurnitureInstance
  preferences: UnitPreferences
  onSetHeight: (heightMm: number) => void
  onSetElevation: (elevationMm: number) => void
}

function VerticalFields({
  furniture,
  preferences,
  onSetHeight,
  onSetElevation,
}: VerticalFieldsProps): ReactElement {
  return (
    <>
      <LengthField
        inputId={`furniture-height-${furniture.id}`}
        label="Height"
        valueMm={furniture.height}
        preferences={preferences}
        onCommitMm={onSetHeight}
      />
      <LengthField
        inputId={`furniture-elevation-${furniture.id}`}
        label="Elevation"
        valueMm={furniture.elevationZ}
        preferences={preferences}
        onCommitMm={onSetElevation}
      />
    </>
  )
}

export function FurnitureInspector({
  floorId,
  furniture,
  units,
  dispatch,
}: FurnitureInspectorProps): ReactElement {
  const preferences = PREFERENCES_BY_UNITS[units]

  return (
    <Stack gap="space-2">
      <NameField
        inputId={`furniture-name-${furniture.id}`}
        name={furniture.name ?? ''}
        onCommit={(name) => dispatch(setFurnitureName(floorId, furniture.id, name))}
      />
      <AngleField
        inputId={`furniture-angle-${furniture.id}`}
        rotation={furniture.rotation}
        onCommit={(rotation) => dispatch(rotateFurniture(floorId, furniture.id, rotation))}
      />
      <FootprintFields
        furniture={furniture}
        preferences={preferences}
        onResize={(footprint) => dispatch(resizeFurniture(floorId, furniture.id, footprint))}
      />
      <VerticalFields
        furniture={furniture}
        preferences={preferences}
        onSetHeight={(mm) => dispatch(setFurnitureHeight(floorId, furniture.id, mm))}
        onSetElevation={(mm) => dispatch(setFurnitureElevation(floorId, furniture.id, mm))}
      />
    </Stack>
  )
}
