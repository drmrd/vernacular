import type { ReactElement } from 'react'
import {
  setFloorPeriod,
  setProjectPeriod,
  type Floor,
  type Project,
  type ProjectCommand,
} from '../../core'
import { SectionLabel, Stack } from '../design-system'
import { PeriodField, PeriodOverrideField } from '../metadata/period-field'

const SECTION_NAME = 'Building period'
const PROJECT_PERIOD_HINT =
  'Sets how new roofs and porches start. The ones already drawn stay as they are.'

export interface PeriodSectionProps {
  project: Readonly<Project>
  /** The active floor, or undefined in a project with no floors. */
  floor: Floor | undefined
  dispatch: (command: ProjectCommand) => void
}

export function PeriodSection({ project, floor, dispatch }: PeriodSectionProps): ReactElement {
  return (
    <div role="group" aria-label={SECTION_NAME}>
      <Stack gap="space-2">
        <SectionLabel>{SECTION_NAME}</SectionLabel>
        <PeriodField
          inputId="project-period"
          label="Project period"
          period={project.meta.period}
          hint={PROJECT_PERIOD_HINT}
          onPick={(period) => dispatch(setProjectPeriod(period))}
        />
        {floor !== undefined && (
          <PeriodOverrideField
            inputId={`floor-period-${floor.id}`}
            label="Floor period"
            override={floor.periodOverride}
            inherited={project.meta.period}
            onPick={(period) => dispatch(setFloorPeriod(floor.id, period))}
          />
        )}
      </Stack>
    </div>
  )
}
