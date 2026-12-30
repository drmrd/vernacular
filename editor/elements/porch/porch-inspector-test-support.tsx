// editor/elements/porch/porch-inspector-test-support.tsx
import { render, screen } from '@testing-library/react'
import { expect } from 'vitest'
import userEvent from '@testing-library/user-event'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import type { EditorSession } from '../../../bridge'
import {
  BUILTIN_ELEMENT_KINDS,
  PORCH_KIND_ID,
  createEmptyProject,
  createFloor,
  type Bay,
  type Porch,
  type Project,
  type UnitSystem,
  type Wall,
} from '../../../core'
import { samplePorch } from '../../../core/porch/porch-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { renderElementInspector } from '../element-editor-test-support'
import { singleSelectedElement } from '../selected-element'
import { PorchInspector } from './porch-inspector'
import { porchEditor } from './porch-editor'

export const PORCH_REF = { kind: PORCH_KIND_ID, id: 'porch-sample' }
export const PORCH_FLOOR_ID = 'ground'
/** The wall height of the floor that stores the porch, in millimeters. */
export const FLOOR_WALL_HEIGHT_MM = 2500
/** The grade that puts the deck of the sample porch well above the ground, so its flights have risers. */
export const GRADE_WITH_RISERS_MM = -1200

const MILLIMETERS_PER_METER = 1000

export interface PorchProjectOptions {
  units?: UnitSystem
  /** The grade elevation of the site. Absent: the project has no site, so the grade is the floor. */
  gradeElevation?: number
  /** The north bearing of the site in radians, plan-up to true north. Absent: plan-up is north. */
  northBearing?: number
  /** The walls of the floor. Absent: none. */
  walls?: Wall[]
  /** The bay windows of the floor. Absent: none. */
  bays?: Bay[]
}

/** An invented project with one floor, `ground`, that stores the porches given. */
export function projectWithPorches(
  porches: Porch[],
  { units = 'metric', gradeElevation, northBearing, walls, bays }: PorchProjectOptions = {},
): Project {
  const project = createEmptyProject({
    name: 'T',
    units,
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [
    {
      ...createFloor('Ground', { id: PORCH_FLOOR_ID, defaultCeilingHeight: FLOOR_WALL_HEIGHT_MM }),
      ...(walls && { walls }),
      ...(bays && { bays }),
      porches,
    },
  ]
  if (gradeElevation !== undefined || northBearing !== undefined) {
    project.site = {
      ...(gradeElevation === undefined ? {} : { gradeElevation }),
      ...(northBearing === undefined ? {} : { northBearing }),
    }
  }
  return project
}

/** What the status lines of the inspector say. The Finish section keeps an empty line on the page. */
export function spokenStatuses(): string[] {
  const lines = screen.queryAllByRole('status').map((line) => line.textContent ?? '')
  return lines.filter((text) => text !== '')
}

/** Renders the porch section for a porch of the invented project, with risers unless told. */
export function renderPorch(
  porch: Porch,
  options: PorchProjectOptions = { gradeElevation: GRADE_WITH_RISERS_MM },
  dispatch?: EditorSession['dispatch'],
): { session: EditorSession } {
  return renderElementInspector(porchEditor, {
    project: projectWithPorches([porch], options),
    element: PORCH_REF,
    activeFloorId: PORCH_FLOOR_ID,
    ...(dispatch !== undefined && { dispatch }),
  })
}

/**
 * Renders the porch section directly, with the scene nodes of the sample porch on the
 * `ground` floor and the project given, so the project can disagree with the scene.
 */
export function renderPorchWithProject(project: Project, activeFloorId: string = PORCH_FLOOR_ID) {
  const session = createEditorSession(projectWithPorches([samplePorch()]))
  const graph = session.getSceneGraph()
  const nodes = singleSelectedElement([PORCH_REF], graph, BUILTIN_ELEMENT_KINDS)?.nodes ?? []
  expect(nodes).not.toHaveLength(0)
  render(
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <PorchInspector
          element={PORCH_REF}
          nodes={nodes}
          project={project}
          graph={graph}
          activeFloorId={activeFloorId}
          dispatch={() => undefined}
        />
      </SurfaceSelectionProvider>
    </EditorSessionProvider>,
  )
}

/** The sample porch with no plate height stored, so the plate follows the walls. */
export function samplePorchWithoutPlateHeight(): Porch {
  const porch = samplePorch()
  delete porch.plateHeight
  return porch
}

/** The porch the session stores on the floor, or undefined when it holds none. */
export function storedPorch(session: EditorSession): Porch | undefined {
  return session.getProject().floors[0]?.porches?.[0]
}

/** The text a length field shows for a value in millimeters, as meters. */
export function metersText(mm: number): string {
  return String(mm / MILLIMETERS_PER_METER)
}

/** Types a length into the field with the label, looked up in `scope` (the whole screen by default). */
export async function enterLength(
  label: string,
  millimeters: number,
  scope: Pick<typeof screen, 'getByLabelText'> = screen,
) {
  const user = userEvent.setup()
  const input = scope.getByLabelText(label)
  await user.clear(input)
  await user.type(input, `${metersText(millimeters)}{Enter}`)
}
