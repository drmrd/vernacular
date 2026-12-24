import type { ReactElement } from 'react'
import {
  floorAbove,
  floorStructureDepth,
  preferencesForUnits,
  setFloorCeilingHeight,
  setStoryHeight,
  storyHeightUpTo,
  type Floor,
  type Project,
  type UnitPreferences,
} from '../../core'
import { SectionLabel, Stack } from '../design-system'
import { LengthField, LiveLengthField } from '../plan/length-field'

const SECTION_NAME = 'Floor heights'

/** The floor structure follows from the other heights, so it takes no entry. */
function ignoreTyped(): void {}

interface FieldsUpToTheFloorAboveProps {
  floor: Floor
  above: Floor
  preferences: UnitPreferences
}

/** The heights that a floor has only where another floor is above it. */
function FieldsUpToTheFloorAbove({
  floor,
  above,
  preferences,
}: FieldsUpToTheFloorAboveProps): ReactElement {
  return (
    <>
      <LiveLengthField
        inputId={`floor-story-height-${floor.id}`}
        label="Story height"
        notice="From this floor to the floor above"
        valueMm={storyHeightUpTo(floor, above)}
        preferences={preferences}
        onApplyMm={(mm, apply) => apply(setStoryHeight(floor.id, mm))}
      />
      <LengthField
        inputId={`floor-structure-above-${floor.id}`}
        label="Floor structure above"
        valueMm={floorStructureDepth(floor, above)}
        preferences={preferences}
        onCommitMm={ignoreTyped}
        readOnly
      />
    </>
  )
}

export interface FloorHeightsSectionProps {
  project: Readonly<Project>
  floor: Floor
}

export function FloorHeightsSection({ project, floor }: FloorHeightsSectionProps): ReactElement {
  const preferences = preferencesForUnits(project.meta.units)
  const above = floorAbove(project.floors, floor)
  return (
    // A new floor mounts new fields, so no edit or typed text carries over from the last one.
    <div key={floor.id} role="group" aria-label={SECTION_NAME}>
      <Stack gap="space-2">
        <SectionLabel>{SECTION_NAME}</SectionLabel>
        <LiveLengthField
          inputId={`floor-ceiling-height-${floor.id}`}
          label="Ceiling height"
          valueMm={floor.defaultCeilingHeight}
          preferences={preferences}
          onApplyMm={(mm, apply) => apply(setFloorCeilingHeight(floor.id, mm))}
        />
        {above !== undefined && (
          <FieldsUpToTheFloorAbove floor={floor} above={above} preferences={preferences} />
        )}
      </Stack>
    </div>
  )
}
