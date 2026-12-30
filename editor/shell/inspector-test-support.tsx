// Test-only support for the inspector suites. Nothing outside a test imports this,
// so the @testing-library/react dependency never reaches the shipped bundle.
import { render } from '@testing-library/react'
import {
  EditorSessionProvider,
  SelectionProvider,
  ActiveFloorProvider,
  SurfaceSelectionProvider,
  createSelectionStore,
  createActiveFloorStore,
  createSurfaceSelectionStore,
} from '../../bridge'
import { createEditorSession } from '../../session/testing'
import {
  createEmptyProject,
  createFloor,
  type Dimension,
  type Opening,
  type Project,
  type Wall,
} from '../../core'
import { ElementEditorsProvider } from '../elements/element-editors-context'
import type { ElementEditorRegistry } from '../elements/element-editor'
import { Inspector } from './inspector'
import { PaintTarget } from './paint-target-test-support'
import { PlanLiveRegion } from './plan-live-region-test-support'

/** The single-floor plan an inspector test renders against. Every part is optional. */
export interface InspectorFixture {
  walls?: Wall[]
  roomRecords?: Project['roomRecords']
  stairs?: Project['stairs']
  dimensions?: Dimension[]
  openings?: Opening[]
  /** An optional second floor (id `u`), stacked above the ground floor. */
  upperFloor?: { walls?: Wall[]; openings?: Opening[]; dimensions?: Dimension[] }
}

function buildFixtureProject({
  walls = [],
  roomRecords,
  stairs = [],
  dimensions = [],
  openings = [],
  upperFloor,
}: InspectorFixture): Project {
  const project = createEmptyProject({
    name: 'T',
    units: 'imperial',
    period: 'modern',
    appVersion: '0.0.0',
  })
  // createFloor always starts a floor with no dimensions or openings, so a fixture
  // that needs them attaches them to the built floor rather than through the
  // factory options.
  const floor = createFloor('G', { id: 'g', walls })
  floor.dimensions = dimensions
  floor.openings = openings
  project.floors = [floor]
  if (upperFloor !== undefined) {
    const upper = createFloor('U', { id: 'u', walls: upperFloor.walls ?? [] })
    upper.openings = upperFloor.openings ?? []
    upper.dimensions = upperFloor.dimensions ?? []
    project.floors.push(upper)
  }
  if (roomRecords !== undefined) project.roomRecords = roomRecords
  project.stairs = stairs
  return project
}

interface InspectorOptions {
  editors?: ElementEditorRegistry
  followsPaintTarget?: boolean
  planLiveRegion?: boolean
}

/** The inspector with the providers and doubles that the options ask for. */
function inspectorWith(options: InspectorOptions) {
  const inspector = (
    <>
      {options.followsPaintTarget === true && <PaintTarget />}
      <Inspector />
    </>
  )
  const edited =
    options.editors === undefined ? (
      inspector
    ) : (
      <ElementEditorsProvider value={options.editors}>{inspector}</ElementEditorsProvider>
    )
  return options.planLiveRegion === true ? <PlanLiveRegion>{edited}</PlanLiveRegion> : edited
}

/**
 * Render the Inspector over a ready project, wired through the real session, selection,
 * active-floor, and surface-selection stores, so tests drive it the way the editor does.
 * The first floor of the project starts active. With `editors`, the inspector looks the
 * selected kind up in that registry; without it, the inspector uses the built-in one. With
 * `followsPaintTarget`, the active surface moves with the selection as it does in the shell. With
 * `planLiveRegion`, a status named "Plan live region" shows what the plan would speak.
 * Returns the stores to drive it with and the editor session, so a test can undo or redo
 * the way the editor does.
 */
export function renderInspectorOn(project: Project, options: InspectorOptions = {}) {
  const session = createEditorSession(project)
  const selection = createSelectionStore()
  const activeFloor = createActiveFloorStore(project.floors[0]?.id ?? null)
  const surfaceSelection = createSurfaceSelectionStore()
  render(
    <EditorSessionProvider session={session}>
      <SelectionProvider store={selection}>
        <ActiveFloorProvider store={activeFloor}>
          <SurfaceSelectionProvider store={surfaceSelection}>
            {inspectorWith(options)}
          </SurfaceSelectionProvider>
        </ActiveFloorProvider>
      </SelectionProvider>
    </EditorSessionProvider>,
  )
  return { selection, session, activeFloor, surfaceSelection }
}

/**
 * Render the Inspector over a project whose ground floor has id `g` (and, when the
 * fixture asks for one, an upper floor with id `u`). The ground floor starts active.
 */
export function renderInspector(fixture: InspectorFixture = {}) {
  return renderInspectorOn(buildFixtureProject(fixture))
}
