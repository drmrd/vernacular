import type { ReactElement } from 'react'
import {
  floorAbove,
  floorStructureDepth,
  preferencesForUnits,
  setFloorCeilingHeight,
  type Floor,
  type Project,
} from '../../core'
import { SectionLabel, Stack } from '../design-system'
import { LengthField, LiveLengthField } from '../plan/length-field'

const SECTION_NAME = 'Floor heights'

/** The floor structure follows from the other heights, so it takes no entry. */
function ignoreTyped(): void {}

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
          <LengthField
            inputId={`floor-structure-above-${floor.id}`}
            label="Floor structure above"
            valueMm={floorStructureDepth(floor, above)}
            preferences={preferences}
            onCommitMm={ignoreTyped}
            readOnly
          />
        )}
      </Stack>
    </div>
  )
}
